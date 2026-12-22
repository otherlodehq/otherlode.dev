---
title: Set up single sign-on
description: Connect your identity provider, verify your email domain, require single sign-on, create users as they sign in, and remove them when they leave.
order: 50
---

Single sign-on (SSO) lets your people sign in through your company's identity provider, such as Okta or Entra, over SAML or OIDC. An admin sets it up on the **Single sign-on** page in the admin area:

1. [Connect your identity provider](#set-up-an-sso-connection).
2. [Verify your email domain](#verify-a-domain), so the sign-in page knows who to send there.
3. [Enforce SSO](#enforce-sso), if nobody should sign in any other way.

Until you enforce it, people can also sign in with Google, Microsoft or GitHub.

## Before you start

Single sign-on and directory sync are both part of the **Enterprise** plan. On any other plan each is an add-on, and directory sync needs the single sign-on add-on too. To add one, email [support@otherlode.dev](mailto:support@otherlode.dev). Until then the page says "Single sign-on is not in this tenant's plan." or "Directory sync is not in this tenant's plan."

You also need:

- The admin role in Otherlode.
- Access to your identity provider's admin console.
- Access to your domain's DNS settings. You can't enforce SSO without a verified domain.

## Set up an SSO connection

1. In the **SSO connections** card, click **Set up SSO**. WorkOS's Admin Portal opens in a new tab.
2. Follow its steps for your identity provider.
3. Return to the **Single sign-on** page. Once the connection's state is **active**, people can use it. **draft**, **pending** and **validating** mean that the setup isn't finished.

If your browser blocks the new tab, the page shows a link to the portal instead. A link works once and lasts five minutes. Click the button again for a new one.

## Verify a domain

The sign-in page sends someone to your SSO when they type an email on one of your verified domains. You verify a domain by adding a DNS record to it.

1. In the **Verified domains** card, click **Verify a domain**.
2. Enter your domain in the Admin Portal, and add the DNS record it shows you.
3. Return to the **Single sign-on** page. It checks for changes when you load it or switch back to its tab, at most once every 30 seconds.

A subdomain isn't covered by its parent. If you have emails on both `example.com` and `eu.example.com`, verify both.

The table compares what Otherlode has with what WorkOS reports:

| **Difference** | What it means |
|---|---|
| "none" | They agree. A domain also has to read "verified" under **Here** to count. |
| "verified at WorkOS, not added here yet" | Load the page again. |
| "no longer verified through DNS at WorkOS" | Click **Verify a domain** again and check the DNS record. |
| "held by another tenant" | A domain belongs to one tenant, and another has this one. Email [support](mailto:support@otherlode.dev) to move it. Until then it doesn't count as yours for anything on this page. |

If **At WorkOS** says "by hand, which does not count", someone marked the domain as verified without the DNS record. Otherlode accepts only DNS.

## Set up directory sync

Directory sync is optional. When someone is deleted or suspended in your directory, it deletes their user in Otherlode and ends their sessions. When their email changes, their user follows. It never adds anyone.

In the **Directory sync** card, click **Set up directory sync** and follow the Admin Portal's steps.

Changes arrive once a day. [What directory sync does to users](users#what-directory-sync-does-to-users) covers the details, including the changes it doesn't make.

## Enforce SSO

When you enforce SSO, people can sign in to your tenant only through your SSO connection. Google, Microsoft and GitHub stop working for it.

1. **Sign in through your SSO.** Sign out, then sign in again with your company email. This shows that SSO works for you, so you won't lock yourself out.
2. **Check who will be locked out.** The page lists the users whose email is on none of your verified domains. They won't be able to sign in at all. Verify a domain that covers them, or delete their users.
3. **Click Enforce SSO, then confirm.** Every session that didn't come through SSO ends at once. Yours stays. Anyone who then tries another way of signing in sees "[Your tenant requires single sign-on](troubleshooting#your-tenant-requires-single-sign-on)."

If the button is disabled, the page says what is missing:

| Message | What to do |
|---|---|
| "Still needed: an active SSO connection." | [Finish the connection](#set-up-an-sso-connection). |
| "Still needed: a domain verified through DNS." | [Verify a domain](#verify-a-domain). |
| "You signed in without SSO. Sign out, then sign in again through your company's SSO to enforce it." | Do that. Your own email must be on a verified domain. |

### If nobody can sign in

Signing in needs a working connection for as long as SSO is enforced. If yours stops, the page warns you: "SSO is enforced, but the organization has no active SSO connection, so nobody can sign in. Fix the connection in the Admin Portal, or stop enforcing SSO."

Any admin who is still signed in can do either. If no admin is, email [support@otherlode.dev](mailto:support@otherlode.dev), who can stop enforcing SSO for you.

The page also warns when your last verified domain stops being verified: "SSO is enforced, but the organization has no domain verified through DNS. Verify your email domain in the Admin Portal."

### Stop enforcing SSO

Click **Stop enforcing SSO** and confirm. You can do this from any admin session. People can use Google, Microsoft and GitHub again, and nobody is signed out. Just-in-time provisioning turns off too, because it works only while SSO is enforced.

## Provision users just in time

With just-in-time provisioning you don't have to add each person yourself. Someone with no user in your tenant gets one when they first sign in, if all of these hold:

- They sign in through your SSO connection.
- WorkOS has verified their email.
- Their email is on one of your verified domains. A subdomain of one doesn't count.

The new user is a viewer. Change the [role](users#change-a-role) if they need to be an admin.

Enforce SSO first, then click **Turn on just-in-time provisioning**. If you click **Turn off just-in-time provisioning** later, people who already have a user keep it.

## Messages on the page

| Message | What to do |
|---|---|
| "WorkOS did not answer; try again in a minute." | Try again. |
| "WorkOS did not answer, so the connections and directories are unknown and the domains are the ones stored here." | Load the page again later. Sign-ins through SSO may still be working. |
| "The organization has no active SSO connection; set it up in the Admin Portal first." | The connection stopped being active after you loaded the page. The message can name "domain verified through DNS" instead, or both. |
| "Sign in once through your company's SSO first, then enforce SSO from that session; this shows that SSO works and that you can still sign in once it is enforced." | Your session didn't come through SSO, or has ended. Sign in through your SSO and try again. |
| "Just-in-time provisioning needs SSO enforced first." | Someone stopped enforcing SSO after you loaded the page. |
| "The WorkOS organization this tenant is linked to no longer exists. An operator must unlink it before SSO can be set up again." | Email [support](mailto:support@otherlode.dev). |

### When your tenant is unlinked

The first button you click on this page links your tenant to an organization at WorkOS. If that organization is ever deleted, or you ask support to remove the link, you have to set SSO up again. Everyone who signed in through SSO is signed out, and users created just in time are deleted unless an admin has changed their role since. Users you added yourself stay.

If the organization is deleted while SSO is enforced, nobody can sign in until an admin who still has a session stops enforcing it. The link stays until support removes it.

## See who changed what

The [audit log](audit-log#changes-to-single-sign-on) records each Admin Portal link, each change to these settings, and each user created just in time.
