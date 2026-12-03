// A starter set of fintech test cases for the Test Case Management template
// (docs/TEMPLATES.md section 11), added from the QA Overview. Written to the
// ISTQB Certified Tester Foundation Level syllabus v4.0 (test design
// techniques 4.2 and 4.4, test levels 2.2.1, test types 2.2.2, confirmation
// and regression testing 2.2.3) and well-known public references only (OWASP
// Top 10 2021, PCI DSS v4.0, ISO 13616 / ISO 7064 for IBANs, ISO 4217
// currency minor units, HTTP status codes from RFC 9110 and RFC 6585).
//
// No product limits are invented: a value the requirements must supply is
// written as a name in angle brackets (<minimum transfer amount>), and the
// preconditions say where it comes from. Every case starts as Draft so the
// team reviews it against its own requirements before approving it.
// No imports, so `npm test` can load it.

export const STARTER_CATEGORIES = [
    { name: "Authentication & access", description: "Sign-in, two-factor authentication, sessions and account lockout." },
    { name: "Onboarding & KYC", description: "Registration and identity verification (Know Your Customer)." },
    { name: "Payments & transfers", description: "Sending money: amounts, limits, beneficiaries, confirmations and reversals." },
    { name: "Accounts & statements", description: "Balances, transaction history and statements." },
    { name: "Cards", description: "Card controls such as freezing and unfreezing, and how card numbers are shown." },
    { name: "Security", description: "Access control, injection and protection of sensitive data (OWASP Top 10)." },
    { name: "API", description: "Contract validation of the payment and account APIs." },
]

export const STARTER_MODULES = [
    { name: "Sign-in", description: "Email and password sign-in and lockout." },
    { name: "Two-factor authentication", description: "One-time codes." },
    { name: "Session management", description: "Session lifetime and sign-out." },
    { name: "Registration", description: "Creating a customer account." },
    { name: "Identity verification", description: "KYC checks with the verification provider." },
    { name: "Funds transfer", description: "Transfers between accounts and to beneficiaries." },
    { name: "Beneficiaries", description: "Saved payees." },
    { name: "Transaction history", description: "Lists, search and filters of transactions." },
    { name: "Statements", description: "Monthly statements and their downloads." },
    { name: "Card management", description: "Card controls in the app." },
    { name: "Payments API", description: "The API that creates and reads payments." },
    { name: "Accounts API", description: "The API that reads accounts and balances." },
]

const step = (action, expected, data = "") => (data ? { action, data, expected } : { action, expected })

export const STARTER_TEST_CASES = [
    // ─── Authentication & access ───────────────────────────────────────────
    {
        name: "Sign in with a valid email, password and one-time code",
        category: "Authentication & access", module: "Sign-in",
        description: "Verify that a verified customer can sign in with correct credentials and a current one-time code (one value from each valid partition).",
        priority: "critical", scenario_type: "positive", techniques: ["ep"], test_type: "functional", test_level: "system", interface: "ui",
        estimated_minutes: 5, environment: "test",
        preconditions: "A verified customer account exists with two-factor authentication turned on.\nThe customer is signed out.",
        postconditions: "The customer has an authenticated session.",
        steps: [
            step("Open the sign-in page.", "The sign-in form is displayed."),
            step("Enter the registered email and the correct password, then select Sign in.", "The one-time code screen is displayed.", "Registered email; correct password"),
            step("Enter the current one-time code.", "The customer is signed in and the dashboard is displayed.", "Current code from the authenticator"),
        ],
    },
    {
        name: "Sign-in with wrong credentials is refused without revealing which one was wrong",
        category: "Authentication & access", module: "Sign-in",
        description: "Invalid partitions of the sign-in form: a wrong password for a registered email, and an unregistered email. Both must get the same generic message so the response doesn't reveal which emails have accounts (OWASP Authentication Cheat Sheet).",
        priority: "critical", scenario_type: "negative", techniques: ["ep", "error_guessing"], test_type: "security", test_level: "system", interface: "ui",
        estimated_minutes: 10, environment: "test",
        preconditions: "A verified customer account exists. The customer is signed out.",
        postconditions: "No session is created.",
        steps: [
            step("Enter the registered email and a wrong password, then select Sign in.", "Sign-in is refused with a generic message such as \"The email or password is incorrect\".", "Registered email; wrong password"),
            step("Enter an email that has no account and any password, then select Sign in.", "The same generic message is shown, with the same wording.", "Unregistered email"),
            step("Compare the two responses (message, page, and in the browser's network tab the status code).", "Nothing in the responses tells the two cases apart."),
        ],
    },
    {
        name: "The account locks when the failed sign-in limit is reached",
        category: "Authentication & access", module: "Sign-in",
        description: "2-value boundary value analysis on the limit of consecutive failed sign-ins: the attempt before the limit doesn't lock the account, the attempt at the limit does.",
        priority: "high", scenario_type: "edge", techniques: ["bva"], test_type: "security", test_level: "system", interface: "ui",
        estimated_minutes: 15, environment: "test",
        preconditions: "The requirements define <failed sign-in limit> (N).\nA verified customer account exists with no failed attempts recorded.",
        postconditions: "The account is locked; unlock it as the requirements describe before reusing it.",
        steps: [
            step("Enter a wrong password N − 1 times in a row.", "Each attempt is refused; the account is not locked.", "N − 1 wrong attempts"),
            step("Enter a wrong password once more (attempt N).", "The account is locked and the message explains how to unlock it.", "Attempt N"),
            step("Enter the correct password.", "Sign-in is still refused because the account is locked.", "Correct password"),
        ],
    },
    {
        name: "An expired one-time code is refused",
        category: "Authentication & access", module: "Two-factor authentication",
        description: "2-value boundary value analysis on the one-time code's validity period: a code used just before it expires is accepted, a code used once it has expired is refused.",
        priority: "high", scenario_type: "edge", techniques: ["bva"], test_type: "security", test_level: "system", interface: "ui",
        estimated_minutes: 15, environment: "test",
        preconditions: "The requirements define <code validity period>.\nA verified customer with two-factor authentication by emailed or texted code.",
        postconditions: "None.",
        steps: [
            step("Sign in with the correct email and password and request a code.", "A code is sent and the code screen is displayed."),
            step("Enter the code just before the validity period ends.", "The code is accepted and the customer is signed in.", "Validity period − a few seconds"),
            step("Sign out, sign in again, request a new code and wait until the validity period has passed.", "The code screen is still displayed."),
            step("Enter the expired code.", "The code is refused, and the customer can request a new one.", "Validity period + a few seconds"),
        ],
    },
    {
        name: "The session ends after the idle timeout",
        category: "Security", module: "Session management",
        description: "2-value boundary value analysis on the idle timeout: activity just before the timeout keeps the session, inactivity for the full timeout ends it.",
        priority: "high", scenario_type: "edge", techniques: ["bva"], test_type: "security", test_level: "system", interface: "ui",
        estimated_minutes: 30, environment: "test",
        preconditions: "The requirements define <idle session timeout>.\nThe customer is signed in.",
        postconditions: "The customer is signed out.",
        steps: [
            step("Stay idle for just under the idle timeout, then open the transaction history.", "The page opens; the session is still active.", "Timeout − 1 minute"),
            step("Stay idle for the full idle timeout, then open the transaction history.", "The customer is asked to sign in again; no account data is shown.", "Timeout"),
            step("Select Back in the browser.", "No page with account data is shown from the browser's cache."),
        ],
    },

    // ─── Onboarding & KYC ──────────────────────────────────────────────────
    {
        name: "Register a new customer with valid details",
        category: "Onboarding & KYC", module: "Registration",
        description: "Verify registration with one value from each valid partition of the registration form.",
        priority: "high", scenario_type: "positive", techniques: ["ep"], test_type: "functional", test_level: "system", interface: "ui",
        estimated_minutes: 10, environment: "test",
        preconditions: "The email address used has no account yet.",
        postconditions: "A customer account exists and identity verification has been requested.",
        steps: [
            step("Open the registration page and fill in every required field with valid values.", "No validation messages are shown.", "Unused email; valid phone; date of birth over the minimum age"),
            step("Accept the terms and select Create account.", "The account is created and a verification email is sent."),
            step("Open the verification link from the email.", "The email is confirmed and the customer is asked to verify their identity."),
        ],
    },
    {
        name: "Date of birth at the minimum age boundary",
        category: "Onboarding & KYC", module: "Registration",
        description: "2-value boundary value analysis on the minimum age: someone who reaches the minimum age today is accepted, someone one day younger is refused.",
        priority: "high", scenario_type: "edge", techniques: ["bva"], test_type: "functional", test_level: "system", interface: "ui",
        estimated_minutes: 10, environment: "test",
        preconditions: "The requirements define <minimum customer age> (A).",
        postconditions: "Only the first registration creates an account.",
        steps: [
            step("Register with a date of birth exactly A years before today.", "The date of birth is accepted.", "Today − A years"),
            step("Register with a date of birth A years before tomorrow (one day younger).", "Registration is refused with a message about the minimum age.", "Today − A years + 1 day"),
        ],
    },
    {
        name: "Identity verification moves the account through its states",
        category: "Onboarding & KYC", module: "Identity verification",
        description: "State transition testing of the verification states: Pending to Verified, Pending to Rejected, and the invalid transition of a rejected customer trying to send money.",
        priority: "critical", scenario_type: "positive", techniques: ["state_transition"], test_type: "functional", test_level: "system_integration", interface: "api",
        estimated_minutes: 30, environment: "sandbox",
        preconditions: "Two newly registered customers with confirmed emails.\nThe verification provider's sandbox can return an approved and a rejected result.",
        postconditions: "One customer is Verified, the other Rejected.",
        steps: [
            step("Submit identity documents for both customers.", "Both accounts are in the Pending verification state."),
            step("Return an approved result from the sandbox for the first customer.", "The first account becomes Verified and transfers are available."),
            step("Return a rejected result from the sandbox for the second customer.", "The second account becomes Rejected and the customer is told what to do next."),
            step("As the rejected customer, try to start a transfer.", "The transfer is not allowed (invalid transition); no transaction is created."),
        ],
    },

    // ─── Payments & transfers ──────────────────────────────────────────────
    {
        name: "Transfer between own accounts within the available balance",
        category: "Payments & transfers", module: "Funds transfer",
        description: "One value from the valid partition of transfer amounts (above the minimum, within the balance and the limits).",
        priority: "critical", scenario_type: "positive", techniques: ["ep"], test_type: "functional", test_level: "system", interface: "ui",
        estimated_minutes: 10, environment: "test",
        preconditions: "A verified customer with two accounts in the same currency; the first has a balance well above the amount used.",
        postconditions: "The amount has moved from the first account to the second.",
        steps: [
            step("Start a transfer from the first account to the second and enter the amount.", "The amount is accepted.", "An amount inside the valid partition"),
            step("Review and confirm the transfer.", "A confirmation with the amount, accounts and a reference is shown."),
            step("Open both accounts.", "The first balance went down and the second went up by exactly the amount; both histories show the transfer with the same reference."),
        ],
    },
    {
        name: "A transfer above the available balance is refused",
        category: "Payments & transfers", module: "Funds transfer",
        description: "Invalid partition of transfer amounts: more than the available balance. Uses the smallest amount over the balance, so it also checks the boundary.",
        priority: "critical", scenario_type: "negative", techniques: ["ep", "bva"], test_type: "functional", test_level: "system", interface: "ui",
        estimated_minutes: 10, environment: "test",
        preconditions: "A verified customer whose account has a known available balance (B).",
        postconditions: "The balance is unchanged and no transaction exists.",
        steps: [
            step("Start a transfer and enter the available balance plus the smallest currency unit.", "The transfer is refused with an insufficient funds message.", "B + 0.01 (for a currency with 2 decimal places)"),
            step("Enter exactly the available balance.", "The amount is accepted.", "B"),
            step("Cancel, then open the account.", "The balance is still B and no transaction was created."),
        ],
    },
    {
        name: "Transfer amounts at the minimum and maximum limits",
        category: "Payments & transfers", module: "Funds transfer",
        description: "2-value boundary value analysis on both ends of the allowed transfer amount.",
        priority: "high", scenario_type: "edge", techniques: ["bva"], test_type: "functional", test_level: "system", interface: "ui",
        estimated_minutes: 20, environment: "test",
        preconditions: "The requirements define <minimum transfer amount> (MIN) and <maximum amount per transfer> (MAX).\nThe account balance is above MAX.",
        postconditions: "Only the transfers at MIN and MAX were made.",
        steps: [
            step("Enter MIN minus the smallest currency unit.", "Refused with a message naming the minimum.", "MIN − 0.01"),
            step("Enter MIN and confirm.", "The transfer is made.", "MIN"),
            step("Enter MAX and confirm.", "The transfer is made.", "MAX"),
            step("Enter MAX plus the smallest currency unit.", "Refused with a message naming the maximum.", "MAX + 0.01"),
        ],
    },
    {
        name: "Amounts with more decimal places than the currency allows are refused",
        category: "Payments & transfers", module: "Funds transfer",
        description: "Invalid partition of amount formats: more decimal places than the currency's minor unit (ISO 4217). Rounding money silently would move a different amount than the customer typed.",
        priority: "high", scenario_type: "negative", techniques: ["ep"], test_type: "functional", test_level: "system", interface: "ui",
        estimated_minutes: 10, environment: "test",
        preconditions: "An account in a currency with 2 decimal places (for example EUR or USD).",
        postconditions: "No transaction was created by the refused amounts.",
        steps: [
            step("Enter an amount with 3 decimal places.", "A validation message is shown; the amount is not rounded.", "10.005"),
            step("Enter an amount with 2 decimal places.", "The amount is accepted and shown with exactly 2 decimal places.", "10.05"),
            step("Enter a negative amount and a zero amount.", "Both are refused with a validation message.", "-10.00; 0.00"),
        ],
    },
    {
        name: "Transfer approval rules (decision table)",
        category: "Payments & transfers", module: "Funds transfer",
        description: "Decision table testing of whether a transfer goes through, needs extra confirmation or is refused. Replace the example conditions with the rules in your payment requirements; keep one step per rule (column).",
        priority: "critical", scenario_type: "positive", techniques: ["decision_table"], test_type: "functional", test_level: "system", interface: "ui",
        estimated_minutes: 25, environment: "test",
        preconditions: "The requirements define <daily transfer limit> and when extra confirmation is needed (for example a first payment to a new beneficiary).\nA saved beneficiary and a new beneficiary are available.",
        postconditions: "Only the allowed transfers were made.",
        steps: [
            step("Rule 1 - within the daily limit, saved beneficiary: send the transfer.", "It goes through without extra confirmation."),
            step("Rule 2 - within the daily limit, new beneficiary: send the transfer.", "Extra confirmation (for example a one-time code) is asked for; after it, the transfer goes through."),
            step("Rule 3 - over the remaining daily limit, saved beneficiary: send the transfer.", "It is refused with a message about the limit."),
            step("Rule 4 - over the remaining daily limit, new beneficiary: send the transfer.", "It is refused with a message about the limit; no confirmation is asked for."),
        ],
    },
    {
        name: "A repeated payment request is processed only once",
        category: "Payments & transfers", module: "Payments API",
        description: "Error guessing: a double click, a retry after a timeout or a resent request must not move money twice. Uses the API's idempotency key, or the duplicate-request rule in your API contract.",
        priority: "critical", scenario_type: "edge", techniques: ["error_guessing"], test_type: "reliability", test_level: "system_integration", interface: "api",
        estimated_minutes: 20, environment: "test",
        preconditions: "API credentials for a test customer with enough balance.\nThe API contract describes how duplicate requests are recognised (for example an idempotency key).",
        postconditions: "Exactly one payment exists.",
        steps: [
            step("Send a valid create-payment request with an idempotency key.", "The payment is created (for example 201 Created) and an id is returned.", "Key K1"),
            step("Send the same request again with the same key.", "No new payment is created; the response returns the first payment (per the API contract)."),
            step("List the account's transactions.", "The payment appears once and the balance went down once."),
        ],
    },
    {
        name: "An IBAN with wrong check digits is refused when adding a beneficiary",
        category: "Payments & transfers", module: "Beneficiaries",
        description: "Invalid partition of account numbers: an IBAN whose check digits fail validation (ISO 13616, checked with ISO 7064 MOD 97-10). Only for products that pay to IBANs.",
        priority: "high", scenario_type: "negative", techniques: ["ep"], test_type: "functional", test_level: "system", interface: "ui",
        estimated_minutes: 10, environment: "test",
        preconditions: "The product sends payments to IBANs. A valid test IBAN is available.",
        postconditions: "Only the valid beneficiary is saved.",
        steps: [
            step("Add a beneficiary with the valid test IBAN with one digit changed.", "The IBAN is refused with a validation message; nothing is saved.", "Valid test IBAN with one digit changed"),
            step("Add a beneficiary with the valid test IBAN.", "The beneficiary is saved.", "Valid test IBAN"),
        ],
    },
    {
        name: "A transfer rejected by the receiving bank is reversed and the customer told",
        category: "Payments & transfers", module: "Funds transfer",
        description: "End-to-end scenario across the app, the payment processor's sandbox and notifications.",
        priority: "critical", scenario_type: "e2e", techniques: ["state_transition"], test_type: "functional", test_level: "system_integration", interface: "ui",
        estimated_minutes: 30, environment: "sandbox",
        preconditions: "The payment processor's sandbox can reject a payment after it was accepted.\nA verified customer with a known balance (B).",
        postconditions: "The balance is B again; the history shows the payment and its reversal.",
        steps: [
            step("Send a transfer to an external beneficiary.", "The transfer is shown as pending and the balance is reduced."),
            step("Make the sandbox reject the payment.", "The transfer's status becomes Failed (or Returned) within the time in the requirements."),
            step("Open the account.", "The balance is B again; the history shows the transfer and its reversal with the same reference."),
            step("Check the customer's notifications.", "The customer was told the transfer failed and the money was returned."),
        ],
    },

    // ─── Accounts & statements ─────────────────────────────────────────────
    {
        name: "Transaction history date filter includes both boundary days",
        category: "Accounts & statements", module: "Transaction history",
        description: "2-value boundary value analysis on the date range filter: transactions on the first and last day are included, the days just outside are not.",
        priority: "medium", scenario_type: "edge", techniques: ["bva"], test_type: "functional", test_level: "system", interface: "ui",
        estimated_minutes: 15, environment: "test",
        preconditions: "An account with transactions on the day before the range, early on its first day, late on its last day and on the day after.\nThe requirements say which time zone the dates use.",
        postconditions: "None.",
        steps: [
            step("Filter the history from the first day to the last day of the range.", "The transactions on the first and last day are listed.", "From day D1 to day D2"),
            step("Look for the transactions on the day before D1 and the day after D2.", "Neither is listed."),
        ],
    },
    {
        name: "A monthly statement's totals match its transactions",
        category: "Accounts & statements", module: "Statements",
        description: "Checklist-based check that a statement is complete and adds up.",
        priority: "medium", scenario_type: "positive", techniques: ["checklist"], test_type: "functional", test_level: "system", interface: "ui",
        estimated_minutes: 20, environment: "test",
        preconditions: "An account with credits and debits during a closed month.",
        postconditions: "None.",
        steps: [
            step("Download the statement for the month.", "The file opens and names the customer, account and period."),
            step("Compare its transactions with the in-app history for the same month.", "Every transaction is on the statement once, with the same date, amount and reference."),
            step("Add the opening balance and the credits, and subtract the debits.", "The result equals the closing balance on the statement."),
        ],
    },

    // ─── Cards ─────────────────────────────────────────────────────────────
    {
        name: "Freeze and unfreeze a card",
        category: "Cards", module: "Card management",
        description: "State transition testing of a card: Active to Frozen and back, with a payment attempt in each state.",
        priority: "high", scenario_type: "positive", techniques: ["state_transition"], test_type: "functional", test_level: "system_integration", interface: "ui",
        estimated_minutes: 20, environment: "sandbox",
        preconditions: "An active test card; the card processor's sandbox can send card payment requests.",
        postconditions: "The card is active again.",
        steps: [
            step("Freeze the card in the app.", "The card shows as frozen."),
            step("Send a card payment from the sandbox.", "The payment is declined."),
            step("Unfreeze the card and send the payment again.", "The card shows as active and the payment is approved."),
        ],
    },
    {
        name: "Card numbers are masked on screens, statements and exports",
        category: "Security", module: "Card management",
        description: "Checklist of the places a card number appears. PCI DSS v4.0 (requirement 3.4.1) allows at most the BIN and the last four digits to be displayed; check against your product's own rule if it is stricter.",
        priority: "high", scenario_type: "positive", techniques: ["checklist"], test_type: "security", test_level: "system", interface: "ui",
        estimated_minutes: 20, environment: "test",
        preconditions: "A customer with a card and card transactions.",
        postconditions: "None.",
        steps: [
            step("Open the card screen and a card transaction.", "The card number is masked as the product's rule says (for example only the last four digits)."),
            step("Download a statement and a transaction export.", "No full card number appears in either file."),
            step("Open the page source and the API responses for the card screen.", "No full card number appears there either."),
        ],
    },

    // ─── Security ──────────────────────────────────────────────────────────
    {
        name: "A customer can't read another customer's account",
        category: "Security", module: "Accounts API",
        description: "Broken access control (OWASP Top 10 2021, A01): changing an account id in a request must not return someone else's data.",
        priority: "critical", scenario_type: "negative", techniques: ["error_guessing"], test_type: "security", test_level: "system", interface: "api",
        estimated_minutes: 20, environment: "test",
        preconditions: "Two test customers, A and B, each with an account. The id of B's account is known.",
        postconditions: "None.",
        steps: [
            step("Signed in as A, request B's account by its id through the API.", "The request is refused (for example 403 Forbidden or 404 Not Found, per the API contract) and no data of B's is returned.", "B's account id"),
            step("Signed in as A, open B's account page by changing the id in the app's address.", "No data of B's is shown."),
            step("Signed in as A, request B's transactions through the API.", "Refused as in step 1."),
        ],
    },
    {
        name: "Search fields treat injection attempts as plain text",
        category: "Security", module: "Transaction history",
        description: "Injection (OWASP Top 10 2021, A03): typical injection strings in the transaction search must be searched for as text, with no extra rows and no technical error details.",
        priority: "critical", scenario_type: "negative", techniques: ["error_guessing", "checklist"], test_type: "security", test_level: "system", interface: "ui",
        estimated_minutes: 20, environment: "test",
        preconditions: "A customer with transactions.",
        postconditions: "None.",
        steps: [
            step("Search the transaction history for a SQL injection string.", "No transactions match; no error or other customers' data is shown.", "' OR '1'='1"),
            step("Search for a script tag.", "The text is shown as typed and no script runs.", "<script>alert(1)</script>"),
            step("Look at the response and any error message.", "No stack trace, SQL or server details are shown."),
        ],
    },

    // ─── API ───────────────────────────────────────────────────────────────
    {
        name: "Payment API rejects invalid requests with field-level errors",
        category: "API", module: "Payments API",
        description: "Invalid partitions of the create-payment request body, one at a time, against the API contract.",
        priority: "high", scenario_type: "negative", techniques: ["ep"], test_type: "functional", test_level: "component_integration", interface: "api",
        estimated_minutes: 20, environment: "test",
        preconditions: "API credentials for a test customer. The API contract (for example an OpenAPI document) lists the required fields and their formats.",
        postconditions: "No payment was created.",
        steps: [
            step("Send a create-payment request without the amount.", "Refused with a client error (for example 400 Bad Request) naming the missing field.", "No amount"),
            step("Send a request with a negative amount.", "Refused with an error naming the amount.", "amount = -1.00"),
            step("Send a request with a currency code that isn't in ISO 4217.", "Refused with an error naming the currency.", "currency = XYZ"),
            step("List the account's payments.", "None of the requests created a payment."),
        ],
    },
    {
        name: "Payment API refuses requests without valid authentication",
        category: "API", module: "Payments API",
        description: "Invalid partitions of credentials: none, expired and malformed.",
        priority: "critical", scenario_type: "negative", techniques: ["ep"], test_type: "security", test_level: "component_integration", interface: "api",
        estimated_minutes: 15, environment: "test",
        preconditions: "A valid and an expired access token for a test customer.",
        postconditions: "No payment was created.",
        steps: [
            step("Send a create-payment request without an access token.", "Refused with 401 Unauthorized; no payment is created.", "No token"),
            step("Send the request with an expired token.", "Refused with 401 Unauthorized.", "Expired token"),
            step("Send the request with a malformed token.", "Refused with 401 Unauthorized; the error doesn't reveal why the token is invalid.", "Malformed token"),
        ],
    },
    {
        name: "API requests over the rate limit get 429 Too Many Requests",
        category: "API", module: "Accounts API",
        description: "Boundary value analysis on the documented rate limit: the last request inside the limit succeeds, the first one over it gets 429 Too Many Requests (RFC 6585).",
        priority: "medium", scenario_type: "edge", techniques: ["bva"], test_type: "reliability", test_level: "system", interface: "api",
        estimated_minutes: 20, environment: "test",
        preconditions: "The API contract documents <rate limit> (R requests per period).\nA test client that can send requests quickly.",
        postconditions: "Wait for the period to end before other API tests.",
        steps: [
            step("Send R requests to read the account within one period.", "All R requests succeed.", "R requests"),
            step("Send one more request in the same period.", "It gets 429 Too Many Requests, with a Retry-After header if the contract promises one.", "Request R + 1"),
            step("Wait until the period ends and send a request.", "It succeeds."),
        ],
    },

    // ─── End-to-end ────────────────────────────────────────────────────────
    {
        name: "New customer registers, is verified, adds money and sends a first transfer",
        category: "Payments & transfers", module: "Funds transfer",
        description: "End-to-end scenario of the main customer journey, through registration, identity verification, funding and a transfer, ending with the statement.",
        priority: "critical", scenario_type: "e2e", techniques: [], test_type: "functional", test_level: "acceptance", interface: "ui",
        estimated_minutes: 45, environment: "staging",
        preconditions: "Staging is connected to the sandboxes of the verification provider and the payment processor.\nAn unused email address.",
        postconditions: "A verified customer with one funded account and one transfer.",
        steps: [
            step("Register a new customer and confirm the email.", "The account is created and identity verification is requested."),
            step("Complete identity verification with an approved sandbox result.", "The account becomes Verified."),
            step("Add money to the account from the sandbox.", "The balance shows the amount added."),
            step("Send a transfer to a saved beneficiary.", "The transfer completes and the balance goes down by the amount (and any fee shown before confirming)."),
            step("Open the transaction history and the statement for the period.", "Both list the funding and the transfer with matching amounts and references."),
        ],
    },
]
