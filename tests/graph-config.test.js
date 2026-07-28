import assert from "node:assert/strict";
import test from "node:test";

import { CYTOSCAPE_INTERACTION_OPTIONS } from "../graph-config.js";

test("trava os elementos sem desabilitar pan e zoom da visualização", () => {
    assert.equal(CYTOSCAPE_INTERACTION_OPTIONS.autoungrabify, true);
    assert.equal(CYTOSCAPE_INTERACTION_OPTIONS.userPanningEnabled, true);
    assert.equal(CYTOSCAPE_INTERACTION_OPTIONS.userZoomingEnabled, true);
});
