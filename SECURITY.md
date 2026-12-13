# ClipNote – security notes

## What a lock protects

A locked note's **content** is encrypted with AES-256-GCM before it is written to `chrome.storage.local`. The note's **title, tags, category, workspace, colour and dates are not encrypted** (they are needed for lists and search). For that reason a locked note's title is never generated from its content, and an auto-generated title is cleared when a note is locked (it shows as "Locked Note" until you choose a title).

A lock keeps casual readers, someone glancing at your screen, a copied profile folder or a backup file away from the content. It does **not** protect against malware or a person who can run code on your computer while a note is unlocked, because the decrypted text and key exist in memory.

## Design (lock format v2)

- **Data key (DEK)** – every locked note has its own random AES-256 key that encrypts the content (new random IV on every save).
- **Password/PIN → key** – PBKDF2-HMAC-SHA-256 with a random 16-byte salt: **600 000** iterations for passwords, **1 000 000** for PINs. The 256-bit result is a *master* value; from it HMAC-SHA-256 derives two independent values with different labels:
  - a **verifier** (stored, used only to check the secret), and
  - a **key-encryption key (KEK)** (never stored) that wraps the DEK.
  Knowing the stored verifier therefore reveals nothing about the KEK.
- **Recovery question** (optional) – the normalised answer (case, spacing and Arabic/Persian letter variants ignored) is run through the same process; its own KEK wraps the *same* DEK. Changing the password re-wraps the DEK and keeps recovery working.
- **Attempt limiter** – after 5 wrong secrets unlocking is delayed (30 s, doubling up to 5 min). The counter is stored, so closing the popup does not reset it.
- **Stale sessions** – an unlocked note is re-checked against what is stored; if it was changed or re-keyed elsewhere, the session is dropped instead of writing with an old key.
- Passwords need at least 6 characters; a PIN is exactly 4 digits.

## Limits you should know

- **A 4-digit PIN is convenience protection, not strong security.** There are only 10 000 possible PINs; anyone who copies your storage can try them offline. The high iteration count slows that down (roughly tens of minutes of work on one modern CPU core – an estimate extrapolated from timings at 150 000 iterations – and much less with a GPU) but cannot make it safe. Use a password for anything sensitive.
- The attempt limiter is a user-interface control; it cannot stop offline guessing against copied data.
- A weak password is weak regardless of the algorithm.

## Upgrading from 1.x (important)

Lock format v1 (1.3.3 and earlier) stored a verifier that was *also* the key-encryption key, so anyone holding the stored data or an exported backup could decrypt locked notes without the password. 2.0.0 fixes this:

- A v1 note is upgraded the first time you unlock it **with its password or PIN**: it gets a new random data key and the v2 format. Short passwords that 1.x allowed are still accepted for this one-time upgrade.
- Unlocking with an old **recovery answer** cannot do that upgrade – the answer does not give us your password. If the old recovery material can open the note it does, but the note stays in the old format until you unlock it once with its password; if it cannot, the unlock is refused with a notice instead of showing an empty note.
- A v1 **recovery question is removed** during that upgrade (its stored material could not be made safe without the answer). The note shows a notice; set a new question.
- Notes locked in 1.x that you have **not** unlocked yet stay in the old format until you do – unlock them once.
- **Delete old backup files** created by 1.x and any copies of the old storage: they still contain the old key material for the content they held.

## Network and permissions

The only network access is `https://api.github.com/` (public release information, GET only). Remote images in Markdown are never loaded. See README.md for the permission list.

## Reporting a problem

Please open an issue at https://github.com/Kourosh242/clipnote/issues. Do not include real notes or passwords.
