// Carrega dados iniciais do LocalStorage ou inicia estruturas vazias
let brickDatabase = JSON.parse(localStorage.getItem('brickDatabase')) || [];
let projectsData = JSON.parse(localStorage.getItem('projectsData')) || {};
let currentProjectName = localStorage.getItem('currentProjectName') || 'Nova Obra Sem Nome';

if (!projectsData[currentProjectName]) {
    projectsData[currentProjectName] = [];
}

window.addEventListener('DOMContentLoaded', () => {
    renderAllBricks();
    updateProjectSelector();
    loadProject(currentProjectName);
});

function saveToStorage() {
    localStorage.setItem('brickDatabase', JSON.stringify(brickDatabase));
    localStorage.setItem('projectsData', JSON.stringify(projectsData));
    localStorage.setItem('currentProjectName', currentProjectName);
}

function updateProjectSelector() {
    const selector = document.getElementById('project-selector');
    selector.innerHTML = '';
    
    Object.keys(projectsData).forEach(projName => {
        const opt = document.createElement('option');
        opt.value = projName;
        opt.innerText = projName;
        if (projName === currentProjectName) opt.selected = true;
        selector.appendChild(opt);
    });
}

document.getElementById('project-selector').addEventListener('change', (e) => {
    const selected = e.target.value;
    loadProject(selected);
});

document.getElementById('btn-new-project-blank').addEventListener('click', () => {
    currentProjectName = 'Nova Obra Sem Nome';
    if (!projectsData[currentProjectName]) {
        projectsData[currentProjectName] = [];
    }
    
    saveToStorage();
    updateProjectSelector();
    loadProject(currentProjectName);
    
    document.getElementById('project-name').value = '';
    document.getElementById('project-name').focus();
});

document.getElementById('btn-save-project-name').addEventListener('click', () => {
    const inputName = document.getElementById('project-name').value.trim();
    
    if (!inputName) {
        alert("Por favor, digite um nome válido para a obra.");
        return;
    }

    if (inputName !== currentProjectName) {
        if (projectsData[currentProjectName] && projectsData[currentProjectName].length > 0) {
            projectsData[inputName] = projectsData[currentProjectName];
            if (currentProjectName === 'Nova Obra Sem Nome') {
                delete projectsData[currentProjectName];
            }
        } else {
            projectsData[inputName] = [];
            if (currentProjectName === 'Nova Obra Sem Nome') {
                delete projectsData[currentProjectName];
            }
        }
        
        currentProjectName = inputName;
        document.getElementById('pdf-project-title').innerText = `Obra: ${currentProjectName}`;
        saveToStorage();
        updateProjectSelector();
        alert(`Obra definida como: "${currentProjectName}" com sucesso!`);
    }
});

function loadProject(name) {
    currentProjectName = name;
    if (!projectsData[currentProjectName]) {
        projectsData[currentProjectName] = [];
    }
    
    document.getElementById('pdf-project-title').innerText = `Obra: ${currentProjectName}`;
    document.getElementById('project-name').value = currentProjectName === 'Nova Obra Sem Nome' ? '' : currentProjectName;
    
    saveToStorage();
    updateProjectSelector();
    renderAllWalls();
}

function getNextBrickId() {
    let id = 1;
    while (brickDatabase.some(b => b.id === id)) {
        id++;
    }
    return id;
}

// EVENTO 1: Cadastrar o Tijolo no Catálogo
document.getElementById('brick-form').addEventListener('submit', function(e) {
    e.preventDefault();

    const name = document.getElementById('brick-name').value;
    const lengthCm = parseFloat(document.getElementById('length').value);
    const widthCm = parseFloat(document.getElementById('width').value);
    const heightCm = parseFloat(document.getElementById('height').value);

    const lengthM = lengthCm / 100;
    const widthM = widthCm / 100;
    const heightM = heightCm / 100;

    const qtyLaying = 1 / (heightM * lengthM);
    const qtyUpright = 1 / (widthM * lengthM);
    const calculatedId = getNextBrickId();

    const newBrick = {
        id: calculatedId,
        name: name,
        dimensions: `${lengthCm}x${widthCm}x${heightCm} cm`,
        qtyLaying: qtyLaying,
        qtyUpright: qtyUpright
    };

    brickDatabase.push(newBrick);
    brickDatabase.sort((a, b) => a.id - b.id);
    
    saveToStorage();
    renderAllBricks();
    document.getElementById('brick-form').reset();
});

function renderAllBricks() {
    const tbody = document.querySelector('#bricks-table tbody');
    tbody.innerHTML = '';

    brickDatabase.forEach((brick, index) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong># ${brick.id}</strong></td>
            <td>${brick.name}</td>
            <td>${brick.dimensions}</td>
            <td>${Math.ceil(brick.qtyLaying)} <small style="color:#7f8c8d;">(${brick.qtyLaying.toFixed(1)})</small> un/m²</td>
            <td>${Math.ceil(brick.qtyUpright)} <small style="color:#7f8c8d;">(${brick.qtyUpright.toFixed(1)})</small> un/m²</td>
            <td><button class="btn-delete" onclick="deleteBrick(${index})">Excluir</button></td>
        `;
        tbody.appendChild(row);
    });
}

function deleteBrick(index) {
    const brick = brickDatabase[index];
    let isBeingUsed = false;
    Object.values(projectsData).forEach(walls => {
        if (walls.some(w => w.brickInfo.startsWith(`#${brick.id} `) || w.brickInfo.split(' ')[0] === `#${brick.id}`)) {
            isBeingUsed = true;
        }
    });

    if (isBeingUsed) {
        alert(`Não é possível excluir o tijolo #${brick.id} porque ele está sendo usado nas paredes.`);
        return;
    }

    if (confirm(`Deseja remover o tijolo "${brick.name}" do catálogo?`)) {
        brickDatabase.splice(index, 1);
        saveToStorage();
        renderAllBricks();
    }
}

document.getElementById('btn-clear-bricks').addEventListener('click', () => {
    let totalWalls = Object.values(projectsData).reduce((sum, list) => sum + list.length, 0);
    if (totalWalls > 0) {
        alert("Limpe todas as paredes de todos os projetos antes de redefinir o catálogo de materiais.");
        return;
    }
    if (confirm("Deseja apagar TODO o catálogo de materiais salvos?")) {
        brickDatabase = [];
        saveToStorage();
        renderAllBricks();
    }
});

// EVENTO 2: Cadastrar Parede por Parede com Desconto Inteligente de Vãos
document.getElementById('wall-form').addEventListener('submit', function(e) {
    e.preventDefault();

    const wallName = document.getElementById('wall-name').value;
    const lengthM = parseFloat(document.getElementById('wall-length').value);
    const heightM = parseFloat(document.getElementById('wall-height').value);
    const brickId = parseInt(document.getElementById('wall-brick-id').value);
    const position = document.getElementById('wall-pos').value;

    // Dados das aberturas
    const doorQty = parseInt(document.getElementById('door-qty').value) || 0;
    const doorW = parseFloat(document.getElementById('door-width').value) || 0;
    const doorH = parseFloat(document.getElementById('door-height').value) || 0;

    const windowQty = parseInt(document.getElementById('window-qty').value) || 0;
    const windowW = parseFloat(document.getElementById('window-width').value) || 0;
    const windowH = parseFloat(document.getElementById('window-height').value) || 0;

    const foundBrick = brickDatabase.find(b => b.id === brickId);

    if (!foundBrick) {
        alert(`Erro: O tijolo de número #${brickId} não existe no catálogo.`);
        return;
    }

    // CÁLCULOS DA ÁREA DEDUÇÃO
    const areaGross = lengthM * heightM;
    const areaDoors = doorQty * (doorW * doorH);
    const areaWindows = windowQty * (windowW * windowH);
    const totalDeduction = areaDoors + areaWindows;
    
    // Área líquida real (não pode ser menor que zero caso digitem errado)
    const areaNet = Math.max(0, areaGross - totalDeduction);

    const consumptionPerMeter = (position === 'deitado') ? foundBrick.qtyLaying : foundBrick.qtyUpright;
    const bricksNeededForWall = Math.ceil(consumptionPerMeter * areaNet);

    // Texto descritivo dos vãos para colocar na tabela de visualização
    let deductionText = "Nenhum";
    if (totalDeduction > 0) {
        let textParts = [];
        if (doorQty > 0) textParts.push(`🚪 ${doorQty} Portas (${areaDoors.toFixed(2)}m²)`);
        if (windowQty > 0) textParts.push(`🪟 ${windowQty} Janelas (${areaWindows.toFixed(2)}m²)`);
        deductionText = textParts.join('<br>');
    }

    const newWall = {
        name: wallName,
        dimensions: `${lengthM.toFixed(2)}m x ${heightM.toFixed(2)}m`,
        areaGross: areaGross,
        deductionInfo: deductionText,
        areaNet: areaNet,
        brickInfo: `#${foundBrick.id} - ${foundBrick.name}`,
        pos: position === 'deitado' ? 'Deitado' : 'Em Pé',
        totalBricks: bricksNeededForWall
    };

    projectsData[currentProjectName].push(newWall);
    
    projectsData[currentProjectName].sort((a, b) => {
        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    });

    saveToStorage();
    renderAllWalls();

    // Limpa apenas os dados mutáveis, retém pé-direito e valores padrão de vãos
    document.getElementById('wall-name').value = '';
    document.getElementById('wall-length').value = '';
    document.getElementById('door-qty').value = '0';
    document.getElementById('window-qty').value = '0';
});

function renderAllWalls() {
    const tbody = document.querySelector('#walls-table tbody');
    tbody.innerHTML = '';

    const currentWalls = projectsData[currentProjectName] || [];

    currentWalls.forEach((wall, index) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${wall.name}</strong></td>
            <td>${wall.areaGross.toFixed(2)} m² <br><small style="color:#7f8c8d;">(${wall.dimensions})</small></td>
            <td style="font-size: 13px; color: #7f8c8d;">${wall.deductionInfo}</td>
            <td><strong style="color:#27ae60;">${wall.areaNet.toFixed(2)} m²</strong></td>
            <td>${wall.brickInfo}<br><small style="color:#7f8c8d;">Posição: ${wall.pos}</small></td>
            <td><strong style="font-size:16px;">${wall.totalBricks} un</strong></td>
            <td class="no-print"><button class="btn-delete" onclick="deleteWall(${index})">Excluir</button></td>
        `;
        tbody.appendChild(row);
    });

    updateTotalGeneral();
}

function deleteWall(index) {
    if (confirm("Remover esta parede do cálculo?")) {
        projectsData[currentProjectName].splice(index, 1);
        saveToStorage();
        renderAllWalls();
    }
}

document.getElementById('btn-clear-obra').addEventListener('click', () => {
    if (confirm(`Tem certeza que deseja APAGAR COMPLETAMENTE a obra "${currentProjectName}"?`)) {
        delete projectsData[currentProjectName];
        
        const remainingProjects = Object.keys(projectsData);
        if (remainingProjects.length === 0) {
            currentProjectName = 'Nova Obra Sem Nome';
            projectsData[currentProjectName] = [];
        } else {
            currentProjectName = remainingProjects[0];
        }
        
        saveToStorage();
        updateProjectSelector();
        loadProject(currentProjectName);
    }
});

function updateTotalGeneral() {
    const totalBox = document.getElementById('total-general-box');
    const currentWalls = projectsData[currentProjectName] || [];

    if (currentWalls.length === 0) {
        totalBox.style.display = 'none';
        return;
    }
    const totalBricksSum = currentWalls.reduce((sum, wall) => sum + wall.totalBricks, 0);
    const totalAreaGrossSum = currentWalls.reduce((sum, wall) => sum + wall.areaGross, 0);
    const totalAreaNetSum = currentWalls.reduce((sum, wall) => sum + wall.areaNet, 0);
    const totalSavedBricks = currentWalls.reduce((sum, wall) => {
        // Quantos tijolos economizou calculando a diferença bruta x líquida
        let diffArea = wall.areaGross - wall.areaNet;
        let brickDatabaseItem = brickDatabase.find(b => wall.brickInfo.startsWith(`#${b.id} `) || wall.brickInfo.split(' ')[0] === `#${b.id}`);
        if(brickDatabaseItem) {
            let cons = wall.pos === 'Deitado' ? brickDatabaseItem.qtyLaying : brickDatabaseItem.qtyUpright;
            return sum + Math.floor(diffArea * cons);
        }
        return sum;
    }, 0);

    totalBox.style.display = 'block';
    totalBox.innerHTML = `
        <strong>📊 TOTAL GERAL DESTA OBRA:</strong><br>
        • Área Bruta de Construção: <strong>${totalAreaGrossSum.toFixed(2)} m²</strong><br>
        • Área Líquida Efetiva de Tijolos: <strong style="color: #27ae60;">${totalAreaNetSum.toFixed(2)} m²</strong><br>
        • Economia por Vãos Calculados: <span style="color: #c0392b; font-weight:bold;">-${totalSavedBricks} tijolos salvos</span><br>
        • Total de Tijolos Necessários: <strong style="font-size: 24px; color: #1a5276; display:block; margin-top:5px;">${totalBricksSum} unidades</strong>.
    `;
}

document.getElementById('btn-print-pdf').addEventListener('click', () => {
    const currentWalls = projectsData[currentProjectName] || [];
    if (currentWalls.length === 0) {
        alert("Não há dados de paredes nesta obra para gerar um relatório.");
        return;
    }
    window.print();
});