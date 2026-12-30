---
title: Manage users and roles
description: Add people to your tenant, change their roles and delete them, why Otherlode refuses to remove the last admin, and what directory sync does to users.
order: 30
---

Nobody can sign in to your tenant until it has a user for them. An admin adds users on the **Users** page: open the tenant menu in the top bar and choose **Admin**.

## What each role can do

| Role | Can do |
|---|---|
| Viewer | Read everything the tenant holds, except the admin pages, and [report a finding as wrong](findings#report-a-wrong-finding). A viewer changes nothing else. |
| Admin | The same, and manage users, [API keys](api-keys), [single sign-on](sso) and the [redaction requirement](require-redaction), [delete a service](data-kept#delete-a-service), and read the [audit log](audit-log). |

A viewer who opens an admin page sees "Only admins can see this page." An API key has no role and can't do any of the admin's work.

A user belongs to one tenant. Someone who works in two tenants has a user in each, with its own role, so nothing you do here changes their access anywhere else.

## Add a user

1. Click **Add user**.
2. Enter the person's **Email**. Use the address that their Google, Microsoft or GitHub account, or your single sign-on, reports. A Microsoft work or school account can't [sign in](sign-in) yet, so ask for another one.
3. Pick a **Role**.
4. Click **Add user**.

Otherlode sends no invitation, so tell the person to sign in at `https://app.otherlode.dev`. See [Sign-in and sessions](sign-in).

| Message | What to do |
|---|---|
| "email must be an address such as name@example.com" | Correct the address. It can have at most 254 characters, with no space or hidden character inside it. |
| "a user with this email already exists" | Your tenant already has this user. Upper and lower case don't matter. |

A tenant that enforces SSO can turn on [just-in-time provisioning](sso#provision-users-just-in-time) instead, which creates a viewer the first time someone signs in.

## Change a role

Pick the other role in the user's **Role** select. It applies at once, even to someone who is signed in.

If you make yourself a viewer, you lose the admin pages at once and only another admin can give them back. The page asks you to confirm with **Make me a viewer**.

## Delete a user

Click **Delete** on the user's row, then **Delete user**. The person is signed out of every browser at once.

You can delete your own user. You're signed out, and you can't sign in again until an admin adds you back.

Removing someone at your identity provider doesn't do this unless you use [directory sync](#what-directory-sync-does-to-users). Until you delete the user here, their open sessions keep working.

## Keep at least one admin

Otherlode refuses to delete the last admin who can sign in, or to make them a viewer:

```text
this is the tenant's last admin who can sign in; make another user an admin and have them sign in first
```

Give another user the **Admin** role and have them sign in, then try again. A new admin counts only after they have signed in once. While your tenant enforces SSO, they must have signed in through your SSO. An admin who doesn't count yet can always be deleted or made a viewer.

The rule doesn't stop directory sync. If your directory removes the last admin, email [support@otherlode.dev](mailto:support@otherlode.dev) to have one added.

## What directory sync does to users

With [directory sync](sso#set-up-directory-sync), your identity provider tells Otherlode when someone leaves, is suspended or changes email. Otherlode applies the changes **once a day**. To cut off access sooner, delete the user yourself.

| In your directory | In Otherlode |
|---|---|
| A person is deleted or suspended | Their user is deleted and their sessions end, even if they are the last admin. |
| A person's email changes | Their user takes the new email and keeps its role. |
| A person is added | Nothing. Add them here, or turn on just-in-time provisioning. |

Some changes don't go through:

- **The new email isn't on one of your [verified domains](sso#verify-a-domain).** The user keeps the old email, and the audit log records **Email change refused**. The same happens when the user has never signed in and their current email isn't on a verified domain.
- **Another user already has the new email, or it isn't a valid address.** The user keeps the old email, and nothing is recorded.
- **You added the person again after they were removed.** Otherlode skips a removal that is more than a minute older than the user.

The first change for a person finds their user by any email the directory holds for them. From then on Otherlode knows the user by the directory's own record of the person, so a later email change doesn't lose them. A removal also deletes a user that has one of the person's emails and isn't linked to anyone in the directory. If you delete a directory and set it up again, users are matched by email once more.

## See who changed a user

The [audit log](audit-log#changes-to-users-and-keys) records every user added, deleted or given a new role, and who did it.
