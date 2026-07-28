import assert from "node:assert/strict";
import test from "node:test";

import {
    CYTOSCAPE_HIGHLIGHT_STYLE,
    CYTOSCAPE_INTERACTION_OPTIONS,
} from "../graph-config.js";

test("trava os elementos sem desabilitar pan e zoom da visualização", () => {
    assert.equal(CYTOSCAPE_INTERACTION_OPTIONS.autoungrabify, true);
    assert.equal(CYTOSCAPE_INTERACTION_OPTIONS.userPanningEnabled, true);
    assert.equal(CYTOSCAPE_INTERACTION_OPTIONS.userZoomingEnabled, true);
});

test("destaca a iteração sem encobrir a cor do ponto", () => {
    assert.equal(CYTOSCAPE_HIGHLIGHT_STYLE["border-width"], 2);
    assert.ok(CYTOSCAPE_HIGHLIGHT_STYLE["underlay-opacity"] > 0);
    assert.ok(CYTOSCAPE_HIGHLIGHT_STYLE["underlay-opacity"] < 0.3);
    assert.ok(CYTOSCAPE_HIGHLIGHT_STYLE["underlay-padding"] > 0);
});
