import assert from "node:assert/strict";
import test from "node:test";

import { solve } from "../karmarkar-solver.js";

function assertApprox(actual, expected, tolerance = 0.01) {
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `esperado ${expected}, recebido ${actual}`
    );
}

function exactTwoDimensionalOptimum(objective, constraints, limits) {
    const candidates = [[0, 0]];

    constraints.forEach((row, index) => {
        if (row[0] > 0) {
            candidates.push([limits[index] / row[0], 0]);
        }
        if (row[1] > 0) {
            candidates.push([0, limits[index] / row[1]]);
        }
    });

    const determinant =
        constraints[0][0] * constraints[1][1] -
        constraints[0][1] * constraints[1][0];
    if (Math.abs(determinant) > 1e-10) {
        candidates.push([
            (
                limits[0] * constraints[1][1] -
                constraints[0][1] * limits[1]
            ) / determinant,
            (
                constraints[0][0] * limits[1] -
                limits[0] * constraints[1][0]
            ) / determinant,
        ]);
    }

    return Math.max(...candidates
        .filter(point =>
            point.every(value => value >= -1e-9) &&
            constraints.every((row, index) =>
                row[0] * point[0] + row[1] * point[1] <=
                limits[index] + 1e-7
            )
        )
        .map(point =>
            objective[0] * point[0] + objective[1] * point[1]
        ));
}

test("resolve um problema limitado com restrições acopladas", () => {
    const result = solve(
        [3, 2],
        [
            [1, 1],
            [1, 0],
        ],
        [4, 2],
        2
    );

    assert.equal(result.success, true);
    assertApprox(result.solution.variables.x1, 2);
    assertApprox(result.solution.variables.x2, 2);
    assertApprox(result.solution.zValue, 10);
    assert.ok(result.steps.length > 1);
});

test("resolve limites independentes para as duas variáveis", () => {
    const result = solve(
        [1, 1],
        [
            [1, 0],
            [0, 1],
        ],
        [2, 3],
        2
    );

    assert.equal(result.success, true);
    assertApprox(result.solution.variables.x1, 2);
    assertApprox(result.solution.variables.x2, 3);
    assertApprox(result.solution.zValue, 5);
});

test("encontra um ponto interior quando os limites são menores que 0,1", () => {
    const result = solve(
        [1, 1],
        [
            [1, 0],
            [0, 1],
        ],
        [0.05, 0.08],
        2
    );

    assert.equal(result.success, true);
    assertApprox(result.solution.variables.x1, 0.05);
    assertApprox(result.solution.variables.x2, 0.08);
    assertApprox(result.solution.zValue, 0.13);
});

test("aceita restrições redundantes sem perder viabilidade", () => {
    const result = solve(
        [1, 1],
        [
            [1, 1],
            [2, 2],
        ],
        [4, 8],
        2
    );

    assert.equal(result.success, true);
    assertApprox(result.solution.zValue, 4);
    assert.ok(
        result.solution.variables.x1 +
        result.solution.variables.x2 <= 4.01
    );
});

test("identifica um problema ilimitado", () => {
    const result = solve(
        [1, 1],
        [
            [-1, 0],
            [0, -1],
        ],
        [1, 1],
        2
    );

    assert.equal(result.success, false);
    assert.match(result.message, /ilimitado/i);
});

test("rejeita dimensões diferentes do escopo da demonstração", () => {
    const result = solve(
        [1, 1, 1],
        [
            [1, 0, 0],
            [0, 1, 0],
        ],
        [1, 1],
        3
    );

    assert.equal(result.success, false);
    assert.match(result.message, /2 variáveis e 2 restrições/i);
});

test("coincide com a solução por vértices em problemas determinísticos", () => {
    let seed = 123456789;
    const random = () => {
        seed = (1664525 * seed + 1013904223) >>> 0;
        return seed / 4294967296;
    };

    for (let example = 0; example < 100; example++) {
        const constraints = [
            [1 + 9 * random(), 1 + 9 * random()],
            [1 + 9 * random(), 1 + 9 * random()],
        ];
        const limits = [
            10 + 90 * random(),
            10 + 90 * random(),
        ];
        const objective = [
            1 + 9 * random(),
            1 + 9 * random(),
        ];
        const expected = exactTwoDimensionalOptimum(
            objective,
            constraints,
            limits
        );
        const result = solve(
            objective,
            constraints,
            limits,
            2
        );

        assert.equal(result.success, true, `exemplo ${example}`);
        assertApprox(result.solution.zValue, expected, 0.02);
    }
});
