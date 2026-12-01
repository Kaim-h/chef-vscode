# AGID third-party data

The extension incorporates a filtered derivative of the Automatically Generated Inflection Database (AGID), release 2016.01.19, by Kevin Atkinson. Its data remains under the original upstream terms, not an assertion of new GPL-only rights over upstream data. Chef's original software remains GPL-3.0-only. The complete upstream README is preserved verbatim beside this document, including all upstream source and copyright notices.

**Copyright 2000-2016 and 2000-2014 by Kevin Atkinson.**

**WordNet 1.6 Copyright 1997 by Princeton University. All rights reserved.**

**UK Advanced Cryptics Dictionary Copyright (c) J Ross Beresford 1993-1999. All Rights Reserved.**

See [README](README) for the applicable terms, disclaimers and further credits. AGID permits use, modification, distribution and sale with preservation of notices; upstream terms also apply. This is a maintainer-facing licensing review, not a legal opinion.

## Provenance and regeneration

Original release: https://sourceforge.net/projects/wordlist/files/AGID/2016.01.19/agid-2016.01.19.tar.gz/download

Documentation: https://wordlist.aspell.net/agid-readme/

The maintainer supplied the release archive. SHA-256 of the supplied archive: 15d2d792d309d2dc838bf75d8abcd3feb36708c219dc5158d4fff70b89e601d1.

- infl.txt SHA-256: df0c8f6edd4193d823abfad9e4ff6f42b4526211516649e1c73d4533aef749fa
- README SHA-256: d7e5fee4bd2d370c231581679e9d4f4a099cef0629f44aa64e0b0b46ed8a8167
- Matching Git blobs located in chrisjbryant/lmgec-lite at commit 8dbcaa77e671209eb42942f0acb10668e63e7ae1, resources/agid-2016.01.19: infl.txt 531c9d02690a4d0f40ab226410c4c4edc9c753f7; README 8d972d42e901906f2fee708fafb5cfd5b65cf93b. Used only as a transfer route; no other code or data from that project.

Run the GPL-licensed original generator:

    node scripts/generate-agid.cjs /path/to/infl.txt /path/to/README

The generated src/semantic/agid-participles.ts contains 8704 roots and 9026 forms, deduplicated by base and spelling. It retains only confirmed part-of-speech verb rows, lowercase alphabetic/apostrophe bases and forms, past-participle fields (shared past/participle when only three fields; explicit separate field otherwise), with documented be and wit exceptions. All flagged forms and variant levels 2 or above are excluded. Unknown field layouts are skipped. Variants below 2 and sense-specific forms are retained without sense resolution. Original curated entries take precedence. Data is automatically generated and not individually validated; it is positive evidence only and not a syntax whitelist. Accents were removed upstream, and no dictionary is exhaustive. No runtime network access or dependencies are required.

The complete original README and this notice must accompany distributed copies of the data, including the VSIX. The bundled code also retains the copyright header.
