import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { supabase, getSessionUser } from './supabase';
import { buildPermissionIndex, can as indexCan, canAnywhere as indexCanAnywhere, highestRoleName, EMPTY_PERMISSIONS } from './permissions';
import { readCache, writeCache } from './dataCache';

// The person's memberships and permissions, remembered for the next visit (dataCache.js)
const ROLES_CACHE_KEY = "roles";

const RoleContext = createContext();

const isSuperAdminRole = (role) => role === "super_admin" || role === "superadmin";
const ROLE_RANK = { super_admin: 4, superadmin: 4, admin: 3, team_lead: 2 };
const roleRank = (role) => ROLE_RANK[role] ?? 1;

// The user's chosen department is remembered per user in this browser
const departmentKey = (userId) => `activeDepartment:${userId}`;
const orgDepartmentKey = (userId) => `orgDepartment:${userId}`;
const readStoredDepartment = (key) => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};
const storeDepartment = (key, teamSpaceId) => {
    try {
        localStorage.setItem(key, teamSpaceId);
    } catch (err) {
        console.warn("Unable to remember department choice", err);
    }
};

// One entry per department, sorted by name so the order is stable
const toDepartments = (memberships) => {
    const byTeam = new Map();
    memberships.forEach((m) => {
        if (!m.team_space_id) return;
        const id = String(m.team_space_id);
        const existing = byTeam.get(id);
        if (!existing || roleRank(m.role) > roleRank(existing.role)) {
            byTeam.set(id, { team_space_id: m.team_space_id, role: m.role, name: m.team_space?.name || "Department" });
        }
    });
    return [...byTeam.values()].sort((a, b) => a.name.localeCompare(b.name));
};

// Default: the first department (alphabetically) where the user has their highest role
const defaultDepartmentId = (departments) => {
    if (departments.length === 0) return null;
    const top = Math.max(...departments.map((d) => roleRank(d.role)));
    return String(departments.find((d) => roleRank(d.role) === top).team_space_id);
};

export function RoleProvider({ children }) {
    const [userRole, setUserRole] = useState(null);
    const [realUserRole, setRealUserRole] = useState(null);
    const [roleLoading, setRoleLoading] = useState(true);
    const [superAdminMembership, setSuperAdminMembership] = useState(null);
    const [departments, setDepartments] = useState([]);
    const [activeDepartmentId, setActiveDepartmentId] = useState(null);
    // Super admins: the department picked in their sidebar / on the Department page
    const [orgDepartmentId, setOrgDepartmentId] = useState(null);
    const [roleUserId, setRoleUserId] = useState(null);
    const [simulatedRole, setSimulatedRole] = useState(null);
    // What the database says this person may do (docs/RBAC.md). Controls are
    // shown from this, never from role names.
    const [permissions, setPermissions] = useState(EMPTY_PERMISSIONS);
    const [roleName, setRoleName] = useState("Member");

    useEffect(() => {
        // Sets everything from the person's memberships and permissions (fresh or remembered)
        const applyRoles = (userId, memberships, permissionRows) => {
            setPermissions(buildPermissionIndex(permissionRows || []));
            setRoleName(highestRoleName(memberships || []));
            setRoleUserId(userId);
            setOrgDepartmentId(readStoredDepartment(orgDepartmentKey(userId)));
            if (memberships && memberships.length > 0) {
                const depts = toDepartments(memberships);
                setDepartments(depts);
                const stored = readStoredDepartment(departmentKey(userId));
                const storedIsValid = depts.some((d) => String(d.team_space_id) === stored);
                setActiveDepartmentId(storedIsValid ? stored : defaultDepartmentId(depts));
                // An org-level admin (admin with no department) manages the whole
                // organization, same as is_org_admin() in the database
                const isOrgWide = m =>
                    isSuperAdminRole(m.role) || (m.role === "admin" && !m.team_space_id);
                const superMembership = memberships.find(isOrgWide);
                const hasAdmin = memberships.some(m => m.role === "admin");
                setSuperAdminMembership(superMembership || null);
                const role = superMembership ? "superadmin" : hasAdmin ? "admin" : (memberships[0].role || "member");
                setUserRole(role);
                setRealUserRole(role);
            } else {
                setUserRole("member");
                setRealUserRole("member");
            }
        };

        const fetchRole = async () => {
            setRoleLoading(true);
            try {
                const authData = { user: await getSessionUser() };
                const userId = authData?.user?.id;

                if (!userId) {
                    setUserRole(null);
                    setRoleLoading(false);
                    return;
                }

                // A repeat visit: the last roles show at once, the fresh ones replace them
                const remembered = readCache(ROLES_CACHE_KEY)?.value;
                if (remembered) {
                    applyRoles(userId, remembered.memberships, remembered.permissionRows);
                    setRoleLoading(false);
                }

                // Check for highest role among memberships
                const [{ data: memberships, error }, { data: permissionRows, error: permissionError }] = await Promise.all([
                    supabase
                        .from("memberships")
                        .select("role, team_space_id, team_space:team_spaces(name)")
                        .eq("user_id", userId),
                    supabase.rpc("my_permissions"),
                ]);

                // Without the list nothing is offered; the database still decides every action
                if (permissionError) console.error("Loading permissions failed:", permissionError);
                if (error) console.warn("Error fetching role:", error);
                if (!error && !permissionError) {
                    applyRoles(userId, memberships, permissionRows);
                    writeCache(ROLES_CACHE_KEY, { memberships, permissionRows });
                } else if (!remembered) {
                    // Nothing better to show: what loaded, and "member" for a failed role
                    applyRoles(userId, error ? [] : memberships, permissionError ? [] : permissionRows);
                }
            } catch (err) {
                console.error("RoleContext fetch error:", err);
                setUserRole((current) => current ?? "member");
                setRealUserRole((current) => current ?? "member");
            } finally {
                setRoleLoading(false);
            }
        };

        fetchRole();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
            if (event === 'SIGNED_IN') {
                fetchRole();
            } else if (event === 'SIGNED_OUT') {
                setUserRole(null);
                setSuperAdminMembership(null);
                setPermissions(EMPTY_PERMISSIONS);
                setRoleName("Member");
                setDepartments([]);
                setActiveDepartmentId(null);
                setRoleUserId(null);
                setOrgDepartmentId(null);
                setRoleLoading(false);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    const activeRole = simulatedRole || userRole;
    const isSuperAdmin = activeRole === "superadmin" || activeRole === "super_admin";
    const isAdmin = activeRole === "admin";
    
    // Only real Superadmins or Admins can simulate other roles
    const canSimulate = realUserRole === "superadmin" || realUserRole === "super_admin" || realUserRole === "admin";

    // The membership the app works in. Super admins keep their super-admin
    // membership (they pick departments with their own picker); everyone else
    // gets the department chosen in the switcher.
    const activeDepartment = useMemo(
        () => departments.find((d) => String(d.team_space_id) === activeDepartmentId) || null,
        [departments, activeDepartmentId]
    );
    const membershipData = superAdminMembership || activeDepartment;

    const setActiveDepartment = useCallback((teamSpaceId) => {
        const id = String(teamSpaceId);
        setActiveDepartmentId(id);
        if (roleUserId) storeDepartment(departmentKey(roleUserId), id);
    }, [roleUserId]);

    const setOrgDepartment = useCallback((teamSpaceId) => {
        const id = teamSpaceId ? String(teamSpaceId) : null;
        setOrgDepartmentId(id);
        if (roleUserId && id) storeDepartment(orgDepartmentKey(roleUserId), id);
    }, [roleUserId]);

    // can("project.create", departmentId) for a department permission,
    // can("announcement.manage") for an organization one
    const can = useCallback((permission, departmentId = null) => indexCan(permissions, permission, departmentId), [permissions]);
    const canAnywhere = useCallback((permission) => indexCanAnywhere(permissions, permission), [permissions]);

    return (
        <RoleContext.Provider value={{ can, canAnywhere, roleName, userRole: activeRole, realUserRole, roleLoading, isSuperAdmin, isAdmin, membershipData, departments, activeDepartment, setActiveDepartment, orgDepartmentId, setOrgDepartment, simulatedRole, setSimulatedRole, canSimulate }}>
            {children}
        </RoleContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRole() {
    return useContext(RoleContext);
}
