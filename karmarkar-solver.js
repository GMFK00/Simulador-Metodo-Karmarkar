// --- Funções Auxiliares de Álgebra Linear ---
function vectorSubtract(a, b) { return a.map((val, i) => val - b[i]); }
function vectorAdd(a, b) { return a.map((val, i) => val + b[i]); }
function scaleVector(vec, scalar) { return vec.map(val => val * scalar); }
function dotProduct(a, b) { return a.reduce((sum, val, i) => sum + val * b[i], 0); }
function matrixVectorMultiply(mat, vec) { return mat.map(row => dotProduct(row, vec)); }

function invertMatrix(M) {
    const n = M.length;
    if (n === 0 || M.some(row => row.length !== n)) return null;
    const augmented = M.map((row, i) => [...row, ...Array(n).fill(0).map((_, j) => (i === j ? 1 : 0))]);
    for (let i = 0; i < n; i++) {
        let pivotRow = i;
        for (let j = i + 1; j < n; j++) {
            if (Math.abs(augmented[j][i]) > Math.abs(augmented[pivotRow][i])) {
                pivotRow = j;
            }
        }
        [augmented[i], augmented[pivotRow]] = [augmented[pivotRow], augmented[i]];
        const pivot = augmented[i][i];
        if (Math.abs(pivot) < 1e-9) return null;
        for (let j = i; j < 2 * n; j++) augmented[i][j] /= pivot;
        for (let j = 0; j < n; j++) {
            if (i !== j) {
                const factor = augmented[j][i];
                for (let k = i; k < 2 * n; k++) augmented[j][k] -= factor * augmented[i][k];
            }
        }
    }
    return augmented.map(row => row.slice(n));
}

// Função principal do solver
export function solve(C, A, b, numVars) {
    const steps = [];
    const numConstraints = A.length;
    
    // Verificação explícita para o caso visualizável.
    if (numVars !== 2 || numConstraints !== 2) {
        return { success: false, message: "Esta visualização funciona apenas para problemas com 2 variáveis e 2 restrições.", steps };
    }

    const numTotalVars = numVars + numConstraints;
    
    const A_std = A.map((row, i) => {
        const slackRow = Array(numConstraints).fill(0);
        slackRow[i] = 1;
        return [...row, ...slackRow];
    });
    const C_std = [...C, ...Array(numConstraints).fill(0)];

    let x_current = Array(numTotalVars).fill(0.1);
    for (let i = 0; i < numConstraints; i++) {
        const s_val = b[i] - dotProduct(A[i], x_current.slice(0, numVars));
        if (s_val <= 0) {
            return { success: false, message: "Não foi possível encontrar um ponto inicial viável.", steps };
        }
        x_current[numVars + i] = s_val;
    }
    steps.push({ type: 'point', point: x_current.slice(0, 2), iteration: 0 });

    const MAX_ITERATIONS = 50; 
    const a = 0.5; // Fator de passo para estabilidade
    const tolerance = 1e-7;

    for (let k = 0; k < MAX_ITERATIONS; k++) {
        const D = Array(numTotalVars).fill(0).map(() => Array(numTotalVars).fill(0));
        x_current.forEach((val, i) => {
            D[i][i] = Math.max(val, 1e-9); // Proteção contra valores nulos
        });

        const A_hat = A_std.map(row => row.map((val, j) => val * D[j][j]));
        const c_hat = matrixVectorMultiply(D, C_std);
        const A_hat_T = A_hat[0].map((_, colIndex) => A_hat.map(row => row[colIndex]));
        
        const M = A_hat.map(row => matrixVectorMultiply(A_hat_T, row));
        const M_inv = invertMatrix(M);

        if (!M_inv) {
            return { success: false, message: "Erro de cálculo (matriz singular). As restrições podem ser linearmente dependentes.", steps };
        }
        
        const v = matrixVectorMultiply(A_hat, c_hat);
        const y = matrixVectorMultiply(M_inv, v);
        const AT_y = matrixVectorMultiply(A_hat_T, y);
        const c_p = vectorSubtract(c_hat, AT_y); // gradiente projetado no espaço transformado
        
        const d_x = matrixVectorMultiply(D, c_p); // direção de busca no espaço original
        
        if (Math.sqrt(dotProduct(d_x, d_x)) < tolerance) break; 

        let max_alpha = Infinity;
        for (let i = 0; i < numTotalVars; i++) {
            if (d_x[i] < -tolerance) { 
                max_alpha = Math.min(max_alpha, -x_current[i] / d_x[i]);
            }
        }
        
        if (!isFinite(max_alpha)) {
             return { success: false, message: "Problema ilimitado na direção encontrada.", steps };
        }

        const step_length = a * max_alpha;
        x_current = vectorAdd(x_current, scaleVector(d_x, step_length));
        steps.push({ type: 'point', point: x_current.slice(0, 2), iteration: k + 1 });
        
        if (step_length < tolerance) break;
    }

    const solutionVars = {};
    for (let i = 0; i < numVars; i++) {
        solutionVars[`x${i+1}`] = parseFloat(x_current[i].toFixed(3));
    }

    return {
        success: true,
        solution: {
            variables: solutionVars,
            zValue: parseFloat(dotProduct(C, x_current.slice(0, numVars)).toFixed(3))
        },
        steps
    };
}