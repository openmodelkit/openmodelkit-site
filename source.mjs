// Where the Open Model Kit documents are read from at build time.
//
// By default, `.omk-source/`: a checkout of github.com/openmodelkit/openmodelkit
// that scripts/fetch-docs.mjs makes before every build (OMK_REF picks the
// branch, tag or commit; main by default). For local work, OMK_SOURCE points
// at another checkout, such as the sibling folder ../openmodelkit, which the
// build only reads.

import path from 'node:path';

export const SOURCE_REPO = 'https://github.com/openmodelkit/openmodelkit';
export const SOURCE_DIR = path.resolve(process.env.OMK_SOURCE ?? '.omk-source');
