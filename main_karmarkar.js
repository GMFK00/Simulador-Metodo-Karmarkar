import { solve } from './karmarkar-solver.js';

document.addEventListener('DOMContentLoaded', () => { 
    // --- Referências do DOM e Event Listeners ---
    const numVarsInput = document.getElementById('num-vars');
    const numConstraintsInput = document.getElementById('num-constraints');
    const generateFieldsBtn = document.getElementById('btn-generate-fields');
    const randomFillBtn = document.getElementById('btn-random-fill');
    const simplexForm = document.getElementById('simplex-form');
    const resultsSection = document.getElementById('results');
    const stepsOutput = document.getElementById('steps-output');
    const solutionOutput = document.getElementById('solution-output');
    
    generateFieldsBtn.addEventListener('click', generateInputFields);
    randomFillBtn.addEventListener('click', fillWithRandomData);
    simplexForm.addEventListener('submit', handleSolve);
    simplexForm.addEventListener('reset', handleReset);

    // Variável persistente para a instância do Cytoscape
    let cyInstance = null;

    // --- LÓGICA DE PLOTAGEM ---

    // Função auxiliar para produto escalar
    function dotProduct(a, b) {
        return a.reduce((sum, val, i) => sum + val * b[i], 0);
    }

    // Função para calcular os vértices da região viável
    function calculateVertices(A, b) {
        const constraints = A.map((row, i) => ({ a: row[0], b: row[1], c: b[i] }));
        // Adiciona as restrições dos eixos (x1 >= 0, x2 >= 0)
        const allLines = [
            ...constraints,
            { a: 1, b: 0, c: 0 }, // x1 = 0
            { a: 0, b: 1, c: 0 }  // x2 = 0
        ];
        
        const intersectionPoints = [];
        // Encontra a interseção de todos os pares de linhas
        for (let i = 0; i < allLines.length; i++) {
            for (let j = i + 1; j < allLines.length; j++) {
                const l1 = allLines[i];
                const l2 = allLines[j];
                const det = l1.a * l2.b - l2.a * l1.b;

                if (Math.abs(det) > 1e-9) {
                    const x = (l2.b * l1.c - l1.b * l2.c) / det;
                    const y = (l1.a * l2.c - l2.a * l1.c) / det;
                    
                    // Verifica se o ponto de interseção é viável
                    let isFeasible = true;
                    for(let k = 0; k < constraints.length; k++) {
                        if (constraints[k].a * x + constraints[k].b * y > constraints[k].c + 1e-9) {
                            isFeasible = false;
                            break;
                        }
                    }
                    if (x < -1e-9 || y < -1e-9) {
                        isFeasible = false;
                    }

                    if (isFeasible) {
                        intersectionPoints.push({ x, y });
                    }
                }
            }
        }

        // Remove pontos duplicados
        const uniquePoints = [];
        intersectionPoints.forEach(p => {
            if (!uniquePoints.some(up => Math.abs(up.x - p.x) < 1e-6 && Math.abs(up.y - p.y) < 1e-6)) {
                uniquePoints.push(p);
            }
        });

        if (uniquePoints.length < 3) return []; // Não forma um polígono

        // Ordena os pontos para desenhar o polígono
        const center = uniquePoints.reduce((acc, p) => ({x: acc.x + p.x / uniquePoints.length, y: acc.y + p.y / uniquePoints.length}), {x: 0, y: 0});
        return uniquePoints.sort((a, b) => Math.atan2(a.y - center.y, a.x - center.x) - Math.atan2(b.y - center.y, b.x - center.x));
    }

    // Função principal de plotagem com Cytoscape e escala dinâmica
    function plotKarmarkarWithCytoscape(A, b, result) {
        // Verifica e destrói a instância antiga para evitar vazamento de memória
        if (cyInstance) {
            cyInstance.destroy();
            cyInstance = null;
        }

        const slider = document.getElementById('iteration-slider');
        const label = document.getElementById('iteration-label');
        const container = document.getElementById('cy');

        const vertices = calculateVertices(A, b);
        const pathPoints = result.steps.map(step => ({ x: step.point[0], y: step.point[1] }));
        
        if (vertices.length === 0) {
            container.innerHTML = "<p style='text-align: center; padding: 20px;'>Não foi possível desenhar a região viável. O problema pode ser ilimitado ou ter restrições complexas.</p>";
            return;
        }

        const allPoints = [...vertices, ...pathPoints];
        
        const padding = 50;
        const width = container.clientWidth;
        const height = container.clientHeight;

        const minX = Math.min(...allPoints.map(p => p.x));
        const maxX = Math.max(...allPoints.map(p => p.x));
        const minY = Math.min(...allPoints.map(p => p.y));
        const maxY = Math.max(...allPoints.map(p => p.y));

        const scaleX = (width - 2 * padding) / (maxX - minX || 1);
        const scaleY = (height - 2 * padding) / (maxY - minY || 1);
        const scale = Math.min(scaleX, scaleY);

        const elements = [];

        vertices.forEach((v, i) => {
            elements.push({
                group: 'nodes', 
                data: { 
                    id: `v${i}`,
                    label: `(${v.x.toFixed(2)}, ${v.y.toFixed(2)})`
                },
                position: { 
                    x: padding + (v.x - minX) * scale, 
                    y: padding + (v.y - minY) * scale 
                },
                classes: 'polygon-vertex'
            });
        });
        for (let i = 0; i < vertices.length; i++) {
            elements.push({ group: 'edges', data: { source: `v${i}`, target: `v${(i + 1) % vertices.length}` }, classes: 'polygon-edge' });
        }

        pathPoints.forEach((p, i) => {
            elements.push({
                group: 'nodes', data: { id: `s${i}` },
                position: { 
                    x: padding + (p.x - minX) * scale, 
                    y: padding + (p.y - minY) * scale
                },
                classes: 'path-node'
            });
            if (i > 0) {
                elements.push({ group: 'edges', data: { source: `s${i - 1}`, target: `s${i}` }, classes: 'path-edge' });
            }
        });

        // Atribui a nova instância à variável persistente
        cyInstance = cytoscape({
            container: container,
            elements: elements,
            style: [
                { 
                    selector: '.polygon-vertex', 
                    style: { 
                        'background-color': '#666', 
                        'width': 12, 'height': 12,
                        'label': 'data(label)',
                        'font-size': '12px',
                        'color': '#333',
                        'text-outline-color': '#fff',
                        'text-outline-width': 2,
                        'text-valign': 'top',
                        'text-halign': 'center'
                    } 
                },
                { selector: '.polygon-edge', style: { 'line-color': '#ccc', 'width': 3 } },
                { selector: '.path-node', style: { 'background-color': '#ff6347', 'shape': 'ellipse', 'width': 10, 'height': 10 } },
                { selector: '.path-edge', style: { 'line-color': '#ff6347', 'width': 2, 'target-arrow-shape': 'triangle', 'target-arrow-color': '#ff6347', 'curve-style': 'bezier' } },
                { selector: '#s0', style: { 'background-color': 'green', 'shape': 'star', 'width': 20, 'height': 20, 'label': 'Início', 'font-size': '14px', 'color': 'green', 'text-valign': 'bottom' } },
                { selector: `#s${result.steps.length - 1}`, style: { 'background-color': 'red', 'shape': 'diamond', 'width': 20, 'height': 20, 'label': 'Ótimo', 'font-size': '14px', 'color': 'red', 'text-valign': 'bottom' } },
                { selector: '.highlight', style: { 'border-width': 4, 'border-color': 'blue' } }
            ],
            layout: { name: 'preset' },
            zoomingEnabled: true,
            userZoomingEnabled: true,
            panningEnabled: true,
            userPanningEnabled: true,
        });

        // Lógica do Slider
        slider.max = result.steps.length - 1;
        slider.value = slider.max;
        slider.addEventListener('input', updateGraphVisibility);
        updateGraphVisibility();
        
        function updateGraphVisibility() {
            const currentStep = parseInt(slider.value);
            label.textContent = `Iteração: ${currentStep}`;
            cyInstance.elements('.path-node, .path-edge').style('display', 'none');
            cyInstance.elements('.highlight').removeClass('highlight');
            for (let i = 0; i <= currentStep; i++) {
                cyInstance.getElementById(`s${i}`).style('display', 'element');
                if (i > 0) {
                    cyInstance.edges(`[source="s${i-1}"][target="s${i}"]`).style('display', 'element');
                }
            }
            cyInstance.getElementById(`s${currentStep}`).addClass('highlight');
        }
    }

    // --- FUNÇÃO handleSolve ---
    function handleSolve(event) {
        event.preventDefault();
        if (!validateInputs()) return;
        const numVars = parseInt(numVarsInput.value);
        const graphContainer = document.getElementById('graph-container');
        stepsOutput.innerHTML = ''; solutionOutput.innerHTML = ''; graphContainer.classList.add('hidden');
        try {
            const { C, A, b } = parseInputs();
            const result = solve(C, A, b, numVars);
            if (result.success) {
                stepsOutput.innerHTML = "<h3>Caminho dos Pontos (x1, x2):</h3><ul>";
                result.steps.forEach(step => {
                    stepsOutput.innerHTML += `<li>Iteração ${step.iteration}: (${step.point[0].toFixed(3)}, ${step.point[1].toFixed(3)})</li>`;
                });
                stepsOutput.innerHTML += "</ul>";
                printSolution(result.solution);
                if (numVars === 2) {
                    graphContainer.classList.remove('hidden');
                    plotKarmarkarWithCytoscape(A, b, result);
                }
            } else {
                solutionOutput.innerHTML = `<p><strong>Erro: ${result.message}</strong></p>`;
                if (result.steps && result.steps.length > 0) {
                    stepsOutput.innerHTML = "<h3>Caminho dos Pontos (antes do erro):</h3><ul>";
                    result.steps.forEach(step => {
                        stepsOutput.innerHTML += `<li>Iteração ${step.iteration}: (${step.point[0].toFixed(3)}, ${step.point[1].toFixed(3)})</li>`;
                    });
                    stepsOutput.innerHTML += "</ul>";
                }
            }
            resultsSection.classList.remove('hidden');
            resultsSection.scrollIntoView({ behavior: 'smooth' });
        } catch (error) {
            alert("Erro inesperado ao resolver: " + error.message);
            console.error(error);
        }
    }

    // --- Funções de UI ---
    function printSolution(solution) {
        let html = `<p><strong>Solução Ótima Encontrada!</strong></p><ul>`;
        for (const [key, value] of Object.entries(solution.variables)) {
            html += `<li><strong>${key}</strong> = ${value}</li>`;
        }
        html += `</ul><p>Valor máximo de <strong>Z = ${solution.zValue}</strong></p>`;
        solutionOutput.innerHTML = html;
    }
    
    function generateInputFields() {
        const numVars = parseInt(numVarsInput.value);
        const numConstraints = parseInt(numConstraintsInput.value);
        if (isNaN(numVars) || isNaN(numConstraints) || numVars < 1 || numConstraints < 1) { alert('Por favor, insira um número válido de variáveis e restrições.'); return; }
        const objectiveFunctionDiv = document.getElementById('objective-function');
        const constraintsDiv = document.getElementById('constraints');
        objectiveFunctionDiv.innerHTML = '<span>Z =</span>';
        constraintsDiv.innerHTML = '';
        for (let i = 1; i <= numVars; i++) { objectiveFunctionDiv.innerHTML += `<input type="number" class="obj-coeff" placeholder="c${i}" required><span>x${i}</span>${i < numVars ? '<span>+</span>' : ''}`; }
        for (let i = 1; i <= numConstraints; i++) {
            let constraintHTML = '<div class="equation">';
            for (let j = 1; j < numVars + 1; j++) { constraintHTML += `<input type="number" class="constraint-coeff" data-row="${i - 1}" data-col="${j - 1}" placeholder="a${i}${j}" required><span>x${j}</span>${j < numVars ? '<span>+</span>' : ''}`; }
            constraintHTML += `<span>&le;</span><input type="number" class="rhs" data-row="${i - 1}" placeholder="b${i}" required></div>`;
            constraintsDiv.innerHTML += constraintHTML;
        }
        simplexForm.classList.remove('hidden');
        randomFillBtn.classList.remove('hidden');
        resultsSection.classList.add('hidden');
    }

    function fillWithRandomData() {
        const allInputs = simplexForm.querySelectorAll('input[type="number"]');
        allInputs.forEach(input => {
            if (input.classList.contains('rhs')) { 
                input.value = Math.floor(Math.random() * 91) + 10; 
            } else { 
                input.value = Math.floor(Math.random() * 15) + 1; 
            }
        });
    }

    function validateInputs() {
        const allInputs = simplexForm.querySelectorAll('input[type="number"]');
        let isValid = true;
        allInputs.forEach(input => input.classList.remove('invalid-input'));
        for (const input of allInputs) {
            const value = input.value.trim();
            if (value === '') { alert('Erro de validação: Por favor, preencha todos os campos.'); input.classList.add('invalid-input'); input.focus(); isValid = false; break; }
            if (isNaN(parseFloat(value))) { alert('Erro de validação: Por favor, insira apenas números.'); input.classList.add('invalid-input'); input.focus(); isValid = false; break; }
            if (input.classList.contains('rhs') && parseFloat(value) < 0) { alert('Erro de validação: Os valores do lado direito (b) devem ser não-negativos.'); input.classList.add('invalid-input'); input.focus(); isValid = false; break; }
        }
        return isValid;
    }

    function parseInputs() {
        const C = Array.from(document.querySelectorAll('.obj-coeff')).map(input => parseFloat(input.value));
        const numConstraints = parseInt(numConstraintsInput.value);
        const A = [];
        for (let i = 0; i < numConstraints; i++) { A.push(Array.from(document.querySelectorAll(`.constraint-coeff[data-row="${i}"]`)).map(input => parseFloat(input.value))); }
        const b = Array.from(document.querySelectorAll('.rhs')).map(input => parseFloat(input.value));
        return { C, A, b };
    }

    function handleReset() {
        simplexForm.classList.add('hidden');
        randomFillBtn.classList.add('hidden');
        resultsSection.classList.add('hidden');
        document.getElementById('objective-function').innerHTML = '<span>Z =</span>';
        document.getElementById('constraints').innerHTML = '';
        numVarsInput.value = 2;
        numConstraintsInput.value = 2;
        document.querySelectorAll('.invalid-input').forEach(el => el.classList.remove('invalid-input'));
    }
}); 