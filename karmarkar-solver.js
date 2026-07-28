const MAX_ITERATIONS = 100;
const STEP_FRACTION = 0.5;
const NUMERICAL_TOLERANCE = 1e-8;
const FEASIBILITY_TOLERANCE = 1e-6;

function vectorSubtract(a, b) {
    return a.map((value, index) => value - b[index]);
}

function vectorAdd(a, b) {
    return a.map((value, index) => value + b[index]);
}

function scaleVector(vector, scalar) {
    return vector.map(value => value * scalar);
}

function dotProduct(a, b) {
    return a.reduce((sum, value, index) => sum + value * b[index], 0);
}

function vectorNorm(vector) {
    return Math.sqrt(dotProduct(vector, vector));
}

function matrixVectorMultiply(matrix, vector) {
    return matrix.map(row => dotProduct(row, vector));
}

function invertMatrix(matrix) {
    const size = matrix.length;
    if (size === 0 || matrix.some(row => row.length !== size)) {
        return null;
    }

    const augmented = matrix.map((row, rowIndex) => [
        ...row,
        ...Array.from({ length: size }, (_, columnIndex) =>
            rowIndex === columnIndex ? 1 : 0
        ),
    ]);

    for (let column = 0; column < size; column++) {
        let pivotRow = column;
        for (let row = column + 1; row < size; row++) {
            if (Math.abs(augmented[row][column]) >
                Math.abs(augmented[pivotRow][column])) {
                pivotRow = row;
            }
        }

        [augmented[column], augmented[pivotRow]] =
            [augmented[pivotRow], augmented[column]];

        const pivot = augmented[column][column];
        if (Math.abs(pivot) < NUMERICAL_TOLERANCE) {
            return null;
        }

        for (let index = column; index < 2 * size; index++) {
            augmented[column][index] /= pivot;
        }

        for (let row = 0; row < size; row++) {
            if (row === column) {
                continue;
            }

            const factor = augmented[row][column];
            for (let index = column; index < 2 * size; index++) {
                augmented[row][index] -=
                    factor * augmented[column][index];
            }
        }
    }

    return augmented.map(row => row.slice(size));
}

function validateProblem(objective, constraints, limits, variableCount) {
    if (variableCount !== 2 || constraints.length !== 2) {
        return "Esta demonstração acadêmica aceita exatamente 2 variáveis e 2 restrições.";
    }

    if (objective.length !== variableCount ||
        limits.length !== constraints.length ||
        constraints.some(row => row.length !== variableCount)) {
        return "As dimensões da função objetivo e das restrições são incompatíveis.";
    }

    const values = [
        ...objective,
        ...limits,
        ...constraints.flat(),
    ];
    if (values.some(value => !Number.isFinite(value))) {
        return "Todos os coeficientes devem ser números finitos.";
    }

    if (limits.some(value => value < 0)) {
        return "Os valores do lado direito das restrições devem ser não negativos.";
    }

    return null;
}

function calculateSlacks(constraints, limits, variables) {
    return constraints.map((row, index) =>
        limits[index] - dotProduct(row, variables)
    );
}

function findStrictlyFeasiblePoint(constraints, limits, variableCount) {
    let initialValue = 0.1;

    for (let attempt = 0; attempt < 60; attempt++) {
        const variables = Array(variableCount).fill(initialValue);
        const slacks = calculateSlacks(constraints, limits, variables);

        if (slacks.every(value => value > NUMERICAL_TOLERANCE)) {
            return [...variables, ...slacks];
        }

        initialValue /= 2;
    }

    return null;
}

function isFeasible(constraints, limits, variables) {
    if (variables.some(value => value < -FEASIBILITY_TOLERANCE)) {
        return false;
    }

    return constraints.every((row, index) =>
        dotProduct(row, variables) <=
        limits[index] + FEASIBILITY_TOLERANCE
    );
}

function createNextPoint(
    currentPoint,
    direction,
    initialStep,
    constraints,
    limits,
    variableCount
) {
    let step = initialStep;

    for (let attempt = 0; attempt < 30; attempt++) {
        const candidate = vectorAdd(
            currentPoint,
            scaleVector(direction, step)
        );
        const variables = candidate.slice(0, variableCount);
        const slacks = calculateSlacks(constraints, limits, variables);

        if (variables.every(value => value > 0) &&
            slacks.every(value => value > 0)) {
            return {
                point: [...variables, ...slacks],
                step,
            };
        }

        step /= 2;
    }

    return null;
}

export function solve(objective, constraints, limits, variableCount) {
    const steps = [];
    const validationError = validateProblem(
        objective,
        constraints,
        limits,
        variableCount
    );

    if (validationError) {
        return { success: false, message: validationError, steps };
    }

    const constraintCount = constraints.length;
    const totalVariableCount = variableCount + constraintCount;

    const standardConstraints = constraints.map((row, rowIndex) => {
        const slackColumns = Array(constraintCount).fill(0);
        slackColumns[rowIndex] = 1;
        return [...row, ...slackColumns];
    });
    const standardObjective = [
        ...objective,
        ...Array(constraintCount).fill(0),
    ];

    let currentPoint = findStrictlyFeasiblePoint(
        constraints,
        limits,
        variableCount
    );
    if (!currentPoint) {
        return {
            success: false,
            message: "Não foi possível encontrar um ponto inicial estritamente viável.",
            steps,
        };
    }

    steps.push({
        type: "point",
        point: currentPoint.slice(0, variableCount),
        iteration: 0,
    });

    let converged = false;

    for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
        const diagonal = currentPoint.map(value =>
            Math.max(value, NUMERICAL_TOLERANCE)
        );

        const scaledConstraints = standardConstraints.map(row =>
            row.map((value, column) => value * diagonal[column])
        );
        const scaledObjective = standardObjective.map(
            (value, index) => value * diagonal[index]
        );
        const scaledConstraintsTranspose = scaledConstraints[0].map(
            (_, column) => scaledConstraints.map(row => row[column])
        );

        // A_hat * A_hat^T deve ser quadrada: uma linha e uma coluna
        // para cada restrição. A implementação anterior produzia uma
        // matriz 2 x 4 e tentava invertê-la.
        const normalMatrix = scaledConstraints.map(row =>
            scaledConstraints.map(otherRow =>
                dotProduct(row, otherRow)
            )
        );
        const inverseNormalMatrix = invertMatrix(normalMatrix);

        if (!inverseNormalMatrix) {
            return {
                success: false,
                message: "Não foi possível continuar: o sistema numérico tornou-se singular.",
                steps,
            };
        }

        const projectedRightSide = matrixVectorMultiply(
            scaledConstraints,
            scaledObjective
        );
        const lagrangeMultipliers = matrixVectorMultiply(
            inverseNormalMatrix,
            projectedRightSide
        );
        const projectedComponent = matrixVectorMultiply(
            scaledConstraintsTranspose,
            lagrangeMultipliers
        );
        const projectedGradient = vectorSubtract(
            scaledObjective,
            projectedComponent
        );
        const direction = projectedGradient.map(
            (value, index) => value * diagonal[index]
        );

        if (vectorNorm(projectedGradient) < NUMERICAL_TOLERANCE) {
            converged = true;
            break;
        }

        let maximumStep = Infinity;
        for (let index = 0; index < totalVariableCount; index++) {
            if (direction[index] < 0) {
                maximumStep = Math.min(
                    maximumStep,
                    -currentPoint[index] / direction[index]
                );
            }
        }

        if (!Number.isFinite(maximumStep)) {
            return {
                success: false,
                message: "O problema é ilimitado na direção encontrada.",
                steps,
            };
        }

        const previousVariables = currentPoint.slice(0, variableCount);
        const next = createNextPoint(
            currentPoint,
            direction,
            STEP_FRACTION * maximumStep,
            constraints,
            limits,
            variableCount
        );

        if (!next) {
            return {
                success: false,
                message: "Não foi possível manter um ponto interior durante a iteração.",
                steps,
            };
        }

        currentPoint = next.point;
        const variables = currentPoint.slice(0, variableCount);

        steps.push({
            type: "point",
            point: variables,
            iteration: iteration + 1,
        });

        const displacement = vectorNorm(
            vectorSubtract(variables, previousVariables)
        );
        if (displacement < FEASIBILITY_TOLERANCE ||
            next.step < NUMERICAL_TOLERANCE) {
            converged = true;
            break;
        }
    }

    const variables = currentPoint.slice(0, variableCount);
    if (!converged) {
        return {
            success: false,
            message: `O método não convergiu após ${MAX_ITERATIONS} iterações.`,
            steps,
        };
    }

    if (!isFeasible(constraints, limits, variables)) {
        return {
            success: false,
            message: "A aproximação final não atende às restrições dentro da tolerância numérica.",
            steps,
        };
    }

    const solutionVariables = Object.fromEntries(
        variables.map((value, index) => [
            `x${index + 1}`,
            Number(value.toFixed(3)),
        ])
    );

    return {
        success: true,
        solution: {
            variables: solutionVariables,
            zValue: Number(dotProduct(objective, variables).toFixed(3)),
        },
        steps,
    };
}
