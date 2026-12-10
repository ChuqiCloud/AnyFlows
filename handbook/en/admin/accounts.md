# Accounts, email and site settings

## Open registration and sign-in

Choose the sign-in methods the site allows under authentication settings, then decide whether to open registration and whether email verification is required. When configuring OAuth, use the HTTPS callback address of your business site in the third-party application. Confirm the domain and a secure connection before enabling Passkey. Walk from registration to sign-in with an ordinary account and check the default group and model permissions of a new user.

## Configure notification email

Enter the SMTP host, port, sender account and sender name under email settings, and choose the encryption your mail provider requires. In the template editor, pick the email type and edit the subject and HTML body, using the variables the page lists for codes, links or notifications. Keep the variables such emails require.

Send a test email first, then walk through the real flow with a test mailbox. After editing the password reset template, for example, check delivery, the layout on a phone and the domain the reset link points to.

## Add balance to a test account

Open the user's wallet under user management, confirm the account, adjust the balance and enter the amount and reason. Return to the user's wallet to see the entry, create a model key with enough quota and try one paid call. Keep the entry number and the request time when reconciling.

## Adjust navigation

Change the top bar and the signed-in sidebar entries under site settings. After saving, check as a guest, an ordinary user and an administrator. Hiding navigation only changes the page entry; API permissions are still decided by the account role and token authorization.
