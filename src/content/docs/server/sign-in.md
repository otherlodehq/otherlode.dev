---
title: Sign-in and sessions
description: How to sign in to Otherlode, who can, what to do when it refuses you, how long you stay signed in, and what signs you out.
order: 20
---

Sign in at `https://app.otherlode.dev` with one of these:

- Google, GitHub or a personal Microsoft account, such as an Outlook.com one. Use the buttons. Microsoft work and school accounts don't work yet.
- Your company's single sign-on (SSO), if your tenant has [set it up](sso). If your tenant enforces SSO, this is the only way in. The **Email** box on the sign-in page is only for SSO.

There are no passwords, magic links or passkeys. The sign-in page is run by WorkOS AuthKit, and it asks you to sign in every time, even straight after you signed out.

If you see an error, look it up under [Sign-in fails](troubleshooting#sign-in-fails).

## You need a user first

You can't sign yourself up. An admin of your tenant [adds your email](users#add-a-user) first, and picks whether you're an admin or a viewer. The exception is a tenant with [just-in-time provisioning](sso#provision-users-just-in-time), which creates a viewer for you when you sign in through its SSO.

Sign in the first time with an account that has the email your admin added, and that your provider has verified. Upper and lower case don't matter. From then on Otherlode knows you by that account, so changing its email doesn't lock you out.

## The tenant picker

If you can sign in to more than one tenant, you choose one on the page **Choose a tenant**. You have five minutes, and the choice is for this session only. To switch tenant, sign out and sign in again.

A tenant that enforces SSO isn't listed. To reach it, sign in through its SSO, which takes you straight there.

## How a session ends

Otherlode keeps your session in a cookie named `__Host-otherlode_session`, which is `HttpOnly` and `SameSite=Lax`. You stay signed in until you haven't used Otherlode for **7 days**, or until **30 days** after you signed in, whichever comes first. The 7 days can come up to 5 minutes early.

These sign you out sooner:

| What happens | Which sessions end |
|---|---|
| You sign out. | The one in this browser. |
| You sign in again in the same browser, as anyone. | The one that was there. |
| An admin deletes your user. | All of yours. |
| [Directory sync](users#what-directory-sync-does-to-users) removes you, up to a day after your company's directory did. | All of yours. |
| An admin enforces SSO. | Every session in the tenant that didn't come through SSO. |
| The tenant's [link to WorkOS is removed](sso#when-your-tenant-is-unlinked). | Every session in the tenant that came through SSO. |
| The tenant is deleted. | Every session in the tenant. |

You then land on the sign-in page, with no message to say why. Sign in again. A change to your role doesn't end your session, and applies to it at once.

If your company removes you from its identity provider and doesn't use directory sync, your session carries on until it runs out or an admin deletes your user.

## Sign out

Choose **Sign out** in the tenant menu in the top bar. It signs you out of Otherlode in this browser. Your other browsers stay signed in, and so does your Google, Microsoft, GitHub or company account.

## See who signed in

An admin can see sign-ins, sign-outs and some failed sign-ins in the [audit log](audit-log#sign-in-actions). [What Otherlode keeps](data-kept#what-otherlode-stores-about-people) lists what is stored about a user and a session.
