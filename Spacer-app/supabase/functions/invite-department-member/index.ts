// supabase/functions/invite-department-member/index.ts
//
// Called from Department.jsx via supabase.functions.invoke("invite-department-member", ...)
//
// Body: { team_space_id, email, role } for one person, or
//       { team_space_id, people: [{ email, role }, …] } for several in one
//       call (createDepartment.js): the caller, department and permission are
//       checked once, then each person is added or invited, and the reply is
//       { results: [{ email, status?, message?, error? }] } in the same order.
//
// Handles BOTH cases from one endpoint, decided by whether `email` already
// has a Spacer account:
//   - Existing account  -> insert membership immediately, log activity,
//                          send a "you've been added" notification email.
//   - No account yet    -> use Supabase Auth's built-in invite-by-email
//                          (creates the auth user + sends a magic-link
//                          email), then immediately create their profile +
//                          membership row so the department assignment is
//                          already in place by the time they set a password.
//
// SECURITY: the caller's permission (member.add in this department, see
// docs/RBAC.md) is asked of the database as the caller, from their JWT —
// never trusted from the request body. A tampered client call cannot add
// someone without the database agreeing they may.
//
// Deploy: supabase functions deploy invite-department-member
// Required secrets: SITE_URL, RESEND_API_KEY (optional), EMAIL_FROM (optional)
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY are auto-injected.

// @ts-ignore – Deno URL imports, resolved at runtime by the Deno runtime.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts"
// @ts-ignore – Deno URL imports, resolved at runtime by the Deno runtime.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4"
import { corsHeaders } from "../_shared/cors.ts"
import { escapeHtml } from "../_shared/html.ts"
import { sendEmail } from "../_shared/email.ts"
import { callerHeaders, requireMfa } from "../_shared/mfa.ts"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!
const SITE_URL = Deno.env.get("SITE_URL") || "http://localhost:5173"

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
const ROLES = ["member", "admin"]
// People per call (a department's first members)
const MAX_PEOPLE = 50

function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
}

serve(async (req: Request) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })

    try {
        const authHeader = req.headers.get("Authorization")
        if (!authHeader) return json({ error: "Missing Authorization header" }, 401)

        // Re-derive the caller's identity from their JWT.
        const callerClient = createClient(SUPABASE_URL, ANON_KEY, {
            global: { headers: callerHeaders(req) },
        })
        const { data: callerData, error: callerErr } = await callerClient.auth.getUser()
        if (callerErr || !callerData?.user) return json({ error: "Not authenticated" }, 401)
        const mfaBlocked = await requireMfa(callerClient)
        if (mfaBlocked) return mfaBlocked
        const callerId = callerData.user.id

        const body = await req.json().catch(() => ({}))
        const team_space_id = body.team_space_id
        const isBatch = Array.isArray(body.people)
        const people: { email: string; role: string }[] = (isBatch ? body.people : [{ email: body.email, role: body.role }])
            .map((p: { email?: unknown; role?: unknown }) => ({ email: String(p?.email || "").trim().toLowerCase(), role: String(p?.role || "") }))

        if (!team_space_id) return json({ error: "team_space_id is required" }, 400)
        if (people.length === 0 || people.length > MAX_PEOPLE) return json({ error: `Send between 1 and ${MAX_PEOPLE} people` }, 400)
        if (!isBatch && !people[0].email) return json({ error: "email and team_space_id are required" }, 400)
        if (!isBatch && !ROLES.includes(people[0].role)) return json({ error: "Invalid role" }, 400)

        // ── The department must belong to the caller's own organization.
        //    Its organization is always read from the database, never from the
        //    request body, so nobody can act on (or move users into) another org.
        const { data: team } = await admin
            .from("team_spaces")
            .select("id, name, organization_id")
            .eq("id", team_space_id)
            .maybeSingle()

        const { data: inviterProfile } = await admin
            .from("users")
            .select("name, email, organization_id")
            .eq("id", callerId)
            .maybeSingle()

        if (!team || !inviterProfile?.organization_id || team.organization_id !== inviterProfile.organization_id) {
            return json({ error: "Department not found" }, 404)
        }
        const organization_id = team.organization_id
        const inviterName = inviterProfile.name || inviterProfile.email || "A Spacer admin"

        // ── Permission check (server-side, can't be bypassed from the client).
        //    Asked as the CALLER: has_permission() answers for whoever's JWT
        //    this is. Department admins have member.add in their department;
        //    organization roles have it in every department of their organization.
        const { data: mayAdd, error: permissionErr } = await callerClient.rpc("has_permission", {
            p_permission: "member.add",
            p_team_space_id: team_space_id,
        })

        if (permissionErr) return json({ error: "Could not verify permissions" }, 500)

        if (!mayAdd) {
            return json({ error: "You don't have permission to add members to this department." }, 403)
        }

        const context = { team, team_space_id, organization_id, callerId, inviterName }
        if (!isBatch) {
            const outcome = await invitePerson(people[0].email, people[0].role, context)
            return outcome.error ? json({ error: outcome.error }, outcome.httpStatus) : json({ status: outcome.status, message: outcome.message })
        }
        // One at a time, so two rows for the same new account can't race
        const results = []
        for (const person of people) {
            if (!person.email || !ROLES.includes(person.role)) {
                results.push({ email: person.email, error: "An email and a role (member or admin) are required" })
                continue
            }
            const outcome = await invitePerson(person.email, person.role, context)
            results.push(outcome.error
                ? { email: person.email, error: outcome.error }
                : { email: person.email, status: outcome.status, message: outcome.message })
        }
        return json({ results })
    } catch (err) {
        console.error("invite-department-member error:", err)
        const message = err instanceof Error ? err.message : "Unexpected server error"
        return json({ error: message }, 500)
    }
})

type InviteContext = {
    team: { id: string; name: string; organization_id: string }
    team_space_id: string
    organization_id: string
    callerId: string
    inviterName: string
}
type InviteOutcome = { status?: string; message?: string; error?: string; httpStatus?: number }

// Adds one person (existing account) or invites them (new account). The
// caller's right to do so was checked once, before this.
async function invitePerson(email: string, role: string, { team, team_space_id, organization_id, callerId, inviterName }: InviteContext): Promise<InviteOutcome> {
    const fail = (error: string, httpStatus: number): InviteOutcome => ({ error, httpStatus })
    try {
        // ── Does an account already exist for this email?
        const { data: existingUser } = await admin
            .from("users")
            .select("id, name, email, organization_id")
            .eq("email", email)
            .maybeSingle()

        if (existingUser) {
            // Never pull someone out of another organization
            if (existingUser.organization_id && existingUser.organization_id !== organization_id) {
                return fail(`${email} already belongs to another organization.`, 409)
            }

            // Never signed in (invited before and still pending, or invited
            // again after a revoke): they have no password, so "log in" can't
            // work. Supabase's set-password invite goes out instead, and the
            // invite stays pending (Team Space page, Pending invites).
            const { data: authUser } = await admin.auth.admin.getUserById(existingUser.id)
            const hasNeverSignedIn = authUser?.user ? !authUser.user.last_sign_in_at : false

            const { data: existingMembership } = await admin
                .from("memberships")
                .select("id")
                .eq("user_id", existingUser.id)
                .eq("team_space_id", team_space_id)
                .maybeSingle()

            if (existingMembership) {
                // Still pending here: inviting them again sends the invite email again
                if (hasNeverSignedIn) return resendInvite(email)
                return fail(`${email} is already a member of ${team.name}.`, 409)
            }

            const { error: insertMemErr } = await admin.from("memberships").insert({
                user_id: existingUser.id,
                team_space_id,
                role,
            })
            if (insertMemErr) return fail(insertMemErr.message, 500)

            // An account with no organization yet joins this one (same as invite-team-post-launch)
            if (!existingUser.organization_id) {
                const { error: orgErr } = await admin
                    .from("users")
                    .update({ organization_id })
                    .eq("id", existingUser.id)
                if (orgErr) return fail(orgErr.message, 500)
            }

            // The "log in" email would be no use to someone without a password,
            // so if their invite email can't go out, nothing is kept: "Try
            // again" in the invite dialog then starts from scratch.
            if (hasNeverSignedIn) {
                const sent = await resendInvite(email)
                if (sent.error) {
                    await admin.from("memberships").delete().eq("user_id", existingUser.id).eq("team_space_id", team_space_id)
                    if (!existingUser.organization_id) {
                        await admin.from("users").update({ organization_id: null }).eq("id", existingUser.id)
                    }
                    return sent
                }
            }

            // Surfaces in the existing header.jsx in-app notifications feed,
            // which is driven directly off activity_log.
            await admin.from("activity_log").insert({
                entity_type: "membership",
                entity_id: existingUser.id,
                actor_id: callerId,
                action: "invited",
                new_state: { team_space_id, team_name: team.name, role, email },
            })

            // Best-effort audit row. If the `invitations` table hasn't been
            // created yet (see the accompanying migration), this silently
            // no-ops rather than failing the whole request.
            await admin
                .from("invitations")
                .insert({
                    email,
                    organization_id,
                    team_space_id,
                    role,
                    invited_by: callerId,
                    invited_user_id: existingUser.id,
                    status: hasNeverSignedIn ? "pending" : "accepted",
                    accepted_at: hasNeverSignedIn ? null : new Date().toISOString(),
                })
                .then(
                    () => {},
                    () => {}
                )

            if (hasNeverSignedIn) return { status: "invited_new", message: `Invite sent to ${email}` }

            await sendEmail({
                to: email,
                subject: `You've been added to ${team.name} on Spacer`,
                html: addedToTeamEmailHtml({
                    recipientName: existingUser.name,
                    teamName: team.name,
                    role,
                    inviterName,
                    loginUrl: `${SITE_URL}/login`,
                }),
            })

            return { status: "added_existing", message: `${email} added to ${team.name}` }
        }

        // ── No account yet — Supabase's built-in invite creates the auth user
        //    and emails them a magic link to SITE_URL/accept-invite.
        const { data: inviteResult, error: inviteErr } = await admin.auth.admin.inviteUserByEmail(email, {
            redirectTo: `${SITE_URL}/accept-invite`,
            data: {
                invited_team_space_id: team_space_id,
                invited_role: role,
                organization_id,
            },
        })

        if (inviteErr) {
            return fail(inviteErr.message || "Could not send invite email.", 500)
        }

        const newUserId = inviteResult?.user?.id
        if (!newUserId) return fail("Invite email sent, but no user id was returned.", 500)

        // The on_auth_user_created trigger already made the profile row; upsert sets the org on it
        const { error: profileErr } = await admin.from("users").upsert({
            id: newUserId,
            email,
            name: email.split("@")[0],
            organization_id,
        })
        if (profileErr) console.error("Profile insert error (non-fatal):", profileErr.message)

        const { error: newMemErr } = await admin.from("memberships").insert({
            user_id: newUserId,
            team_space_id,
            role,
        })
        if (newMemErr) return fail(newMemErr.message, 500)

        await admin.from("activity_log").insert({
            entity_type: "membership",
            entity_id: newUserId,
            actor_id: callerId,
            action: "invited",
            new_state: { team_space_id, team_name: team.name, role, email },
        })

        await admin
            .from("invitations")
            .insert({
                email,
                organization_id,
                team_space_id,
                role,
                invited_by: callerId,
                invited_user_id: newUserId,
                status: "pending",
            })
            .then(
                () => {},
                () => {}
            )

        // Supabase's inviteUserByEmail() above already sent its own invite
        // email (template editable in Dashboard > Authentication > Email
        // Templates > Invite user) — not sending a second email here.

        return { status: "invited_new", message: `Invite sent to ${email}` }
    } catch (err) {
        console.error("invite-department-member error:", err)
        return fail(err instanceof Error ? err.message : "Unexpected server error", 500)
    }
}

// Sends Supabase's set-password invite again to an account that has never
// signed in. Supabase's email limit comes back as 429, which the invite
// dialog shows as "Email limit reached" and offers to try again.
async function resendInvite(email: string): Promise<InviteOutcome> {
    const { error } = await admin.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${SITE_URL}/accept-invite`,
    })
    if (!error) return { status: "invited_new", message: `Invite sent to ${email}` }
    console.error("Resending the invite failed:", error.message)
    const isRateLimited = error.status === 429
    return {
        error: isRateLimited ? "Email rate limit reached. Try again later." : `Couldn't send the invite email to ${email}.`,
        httpStatus: isRateLimited ? 429 : 502,
    }
}

function addedToTeamEmailHtml({ recipientName, teamName, role, inviterName, loginUrl }: {
    recipientName: string;
    teamName: string;
    role: string;
    inviterName: string;
    loginUrl: string;
}) {
    return `
    <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>You're in ${escapeHtml(teamName)} \u{1F389}</h2>
      <p>Hi ${escapeHtml(recipientName || "there")},</p>
      <p><strong>${escapeHtml(inviterName)}</strong> just added you to <strong>${escapeHtml(teamName)}</strong> on Spacer as a <strong>${escapeHtml(role)}</strong>.</p>
      <p>You already have an account, so just log in and you'll see it in your Departments list.</p>
      <p><a href="${loginUrl}" style="display:inline-block;background:#aff82a;color:#1C1F26;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">Log in to Spacer</a></p>
    </div>
  `
}
