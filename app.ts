import { TuringMachine, MachineState, Rule } from './turing-core';
import { RuleParser } from './parser';
import { PRESETS } from './presets';

const elTapeStrip = document.getElementById('tape-strip') as HTMLElement;
const elDisplayState = document.getElementById('display-current-state') as HTMLElement;
const elInputInitialTape = document.getElementById('input-initial-tape') as HTMLInputElement;
const elInputInitialState = document.getElementById('input-initial-state') as HTMLInputElement;
const elInputAcceptStates = document.getElementById('input-accept-states') as HTMLInputElement;
const elTextareaRules = document.getElementById('textarea-rules') as HTMLTextAreaElement;
const elParsedRulesBody = document.getElementById('parsed-rules-tbody') as HTMLElement;
const elRulesCount = document.getElementById('rules-count') as HTMLElement;
const elBtnPlay = document.getElementById('btn-play') as HTMLButtonElement;
const elBtnPause = document.getElementById('btn-pause') as HTMLButtonElement;
const elBtnStep = document.getElementById('btn-step') as HTMLButtonElement;
const elBtnStop = document.getElementById('btn-stop') as HTMLButtonElement;
const elInputSpeed = document.getElementById('input-speed') as HTMLInputElement;
const elPanelLogs = document.getElementById('panel-logs') as HTMLElement;
const elBtnClearLogs = document.getElementById('btn-clear-logs') as HTMLButtonElement;
const elSelectPreset = document.getElementById('select-preset') as HTMLSelectElement;

const CELL_WIDTH = 64;
const GAP = 6; // Трішки ширший проміжок для естетики
const FULL_CELL_STEP = CELL_WIDTH + GAP;

let machine: TuringMachine | null = null;
let currentRules: Rule[] = [];
let isPlaying = false;
let playTimerId: ReturnType<typeof setTimeout> | null = null;
let currentHighlightedRuleRow: HTMLElement | null = null;

function logMsg(msg: string, type: 'info' | 'error' | 'success' = 'info') {
    const div = document.createElement('div');
    div.className = 'flex items-start gap-2 py-1 border-b border-slate-100/50 last:border-0 text-[11px]';
    
    let icon = '';
    let textClass = 'text-slate-600';
    
    if (type === 'error') {
        icon = `<span class="bg-rose-50 text-rose-600 px-1.5 py-0.5 rounded border border-rose-100 font-extrabold shrink-0 font-sans select-none">Помилка</span>`;
        textClass = 'text-rose-600 font-semibold';
    } else if (type === 'success') {
        icon = `<span class="bg-emerald-50 text-emerald-600 px-1.5 py-0.5 rounded border border-emerald-100 font-extrabold shrink-0 font-sans select-none">Успішно</span>`;
        textClass = 'text-emerald-600 font-semibold';
    } else {
        icon = `<span class="bg-indigo-50 text-indigo-500 px-1.5 py-0.5 rounded border border-indigo-100/30 font-bold shrink-0 font-sans select-none">Інфо</span>`;
        textClass = 'text-slate-500';
    }
    
    const timeStr = new Date().toLocaleTimeString(undefined, { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    div.innerHTML = `<span class="text-[9px] text-slate-300 font-sans select-none self-center">${timeStr}</span> ${icon} <span class="${textClass} self-center">${msg}</span>`;
    
    elPanelLogs.appendChild(div);
    elPanelLogs.scrollTop = elPanelLogs.scrollHeight;
}

elBtnClearLogs.addEventListener('click', () => {
    elPanelLogs.innerHTML = '';
});

function renderRulesTable(rules: Rule[]) {
    elParsedRulesBody.innerHTML = '';
    elRulesCount.textContent = rules.length.toString();

    if (rules.length === 0) {
        elParsedRulesBody.innerHTML = `
            <tr>
                <td colspan="5" class="p-8 text-center text-slate-400 font-sans italic">Заповніть код ліворуч або оберіть готовий пресет, щоб згенерувати правила переходів</td>
            </tr>
        `;
        return;
    }

    rules.forEach((rule) => {
        const tr = document.createElement('tr');
        tr.dataset.state = rule.currentState;
        tr.dataset.symbol = rule.currentSymbol;
        tr.className = 'transition-all duration-200 hover:bg-slate-50/50';

        const dirBadge = rule.direction === 'L' 
            ? '<span class="bg-sky-50 text-sky-600 px-2 py-0.5 border border-sky-100 rounded text-[10px] font-bold font-sans">L</span>' 
            : rule.direction === 'R' 
                ? '<span class="bg-emerald-50 text-emerald-600 px-2 py-0.5 border border-emerald-100 rounded text-[10px] font-bold font-sans">R</span>' 
                : '<span class="bg-slate-100 text-slate-500 px-2 py-0.5 border border-slate-200 rounded text-[10px] font-bold font-sans">N</span>';

        tr.innerHTML = `
            <td class="p-3 pl-5">${rule.currentState}</td>
            <td class="p-3 font-semibold text-slate-800">${rule.currentSymbol === '_' ? '<span class="text-slate-300">_</span>' : rule.currentSymbol}</td>
            <td class="p-3">${rule.newState}</td>
            <td class="p-3 font-semibold text-slate-800">${rule.newSymbol === '_' ? '<span class="text-slate-300">_</span>' : rule.newSymbol}</td>
            <td class="p-3 text-center pr-5">${dirBadge}</td>
        `;
        elParsedRulesBody.appendChild(tr);
    });
}

function highlightRule(state: string, symbol: string) {
    if (currentHighlightedRuleRow) {
        currentHighlightedRuleRow.classList.remove('bg-indigo-50/80', 'text-indigo-900', 'font-semibold');
    }

    const row = elParsedRulesBody.querySelector(`tr[data-state="${state}"][data-symbol="${symbol}"]`) as HTMLElement;
    if (row) {
        row.classList.add('bg-indigo-50/80', 'text-indigo-900', 'font-semibold');
        row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        currentHighlightedRuleRow = row;
    }
}

function renderTape(state: MachineState) {
    elTapeStrip.innerHTML = '';
    elDisplayState.textContent = state.activeState;
    
    const isHalt = state.isHalted || state.isAccepted || state.activeState === 'HALT';
    const isError = state.error;
    
    if (isError) {
        elDisplayState.className = 'bg-rose-50 text-rose-700 px-4 py-1.5 rounded-full font-mono text-base font-bold border border-rose-100 shadow-[0_2px_8px_rgba(244,63,94,0.05)]';
    } else if (state.isAccepted) {
        elDisplayState.className = 'bg-emerald-50 text-emerald-700 px-4 py-1.5 rounded-full font-mono text-base font-bold border border-emerald-100 shadow-[0_2px_8px_rgba(16,185,129,0.05)]';
    } else if (isHalt) {
        elDisplayState.className = 'bg-amber-50 text-amber-700 px-4 py-1.5 rounded-full font-mono text-base font-bold border border-amber-100 shadow-[0_2px_8px_rgba(245,158,11,0.05)]';
    } else {
        elDisplayState.className = 'bg-indigo-50 text-indigo-700 px-4 py-1.5 rounded-full font-mono text-base font-bold border border-indigo-100/50 shadow-[0_2px_8px_rgba(79,70,229,0.05)]';
    }

    const RANGE = 15;
    const minKey = state.headPosition - RANGE;
    const maxKey = state.headPosition + RANGE;

    for (let i = minKey; i <= maxKey; i++) {
        const symbol = state.tape.has(i) ? state.tape.get(i)! : '_';
        const cell = document.createElement('div');

        const isActive = i === state.headPosition;
        const isBlank = symbol === '_';

        let baseClasses = 'absolute w-16 h-16 flex items-center justify-center text-2xl font-mono font-bold rounded-xl transition-all duration-300';
        
        if (isActive) {
            baseClasses += ' bg-white border border-indigo-600 shadow-[0_8px_25px_rgba(79,70,229,0.12)] scale-110 z-10 text-indigo-600';
        } else {
            if (isBlank) {
                baseClasses += ' bg-slate-50/20 border border-slate-200/50 text-slate-300 shadow-none';
            } else {
                baseClasses += ' bg-white border border-slate-200 text-slate-700 shadow-[0_4px_10px_rgba(0,0,0,0.02)] hover:border-slate-300';
            }
        }

        cell.className = baseClasses;
        cell.style.left = `${i * FULL_CELL_STEP}px`;
        cell.style.marginLeft = `-${CELL_WIDTH / 2}px`;
        cell.textContent = symbol;
        
        elTapeStrip.appendChild(cell);
    }

    elTapeStrip.style.transform = `translateX(${-state.headPosition * FULL_CELL_STEP}px)`;
}

function initOrResetMachine() {
    stopPlayLoop();

    const rulesText = elTextareaRules.value;
    try {
        currentRules = RuleParser.parse(rulesText);
        renderRulesTable(currentRules);
    } catch (e: any) {
        logMsg(`Помилка парсингу: ${e.message}`, 'error');
        return false;
    }

    if (currentRules.length === 0) {
        logMsg('Помилка: Немає валідних правил для запуску.', 'error');
        return false;
    }

    const initialTapeRaw = elInputInitialTape.value.trim() || '_';
    const initialTapeChars = initialTapeRaw.split('');
    const initialState = elInputInitialState.value.trim() || 'q0';
    const acceptStates = elInputAcceptStates.value.split(',').map(s => s.trim()).filter(s => s);

    machine = new TuringMachine(
        currentRules,
        initialState,
        acceptStates,
        initialTapeChars,
        '_'
    );

    elTapeStrip.classList.remove('transition-transform');
    renderTape(machine.getMachineState());

    setTimeout(() => elTapeStrip.classList.add('transition-transform'), 50);

    logMsg('Машину зупинено/скинуто в початковий стан. Готово.', 'info');
    return true;
}

function doStep() {
    if (!machine) {
        if (!initOrResetMachine()) return;
    }

    const stateBefore = machine!.getMachineState();
    if (stateBefore.isHalted) {
        logMsg('Машина вже зупинена (HALT).', 'info');
        stopPlayLoop();
        return;
    }

    const currentSymbol = stateBefore.tape.get(stateBefore.headPosition) ?? machine!.blankSymbol;
    highlightRule(stateBefore.activeState, currentSymbol);

    const newState = machine!.step();
    renderTape(newState);

    if (newState.error) {
        logMsg(`Помилка виконання: ${newState.error}`, 'error');
        stopPlayLoop();
    } else if (newState.isAccepted) {
        logMsg(`Машина досягла кінцевого стану: "${newState.activeState}"`, 'success');
        stopPlayLoop();
    } else if (newState.isHalted) {
        logMsg(`Зупинка: Машина зупинилася в стані "${newState.activeState}" (HALT)`, 'info');
        stopPlayLoop();
    }
}

function getDelay() {
    const speed = parseInt(elInputSpeed.value, 10);
    return Math.max(50, 1010 - speed);
}

function playLoop() {
    if (!isPlaying) return;
    doStep();

    if (machine && !machine.getMachineState().isHalted) {
        playTimerId = setTimeout(playLoop, getDelay());
    } else {
        isPlaying = false;
    }
}

function startPlayLoop() {
    if (!machine) {
        if (!initOrResetMachine()) return;
    }
    if (machine!.getMachineState().isHalted) {
        logMsg('Робота завершена. Зробіть скидання (Stop/Reset) для перезапуску.', 'error');
        return;
    }

    if (!isPlaying) {
        isPlaying = true;
        logMsg('Запущено безперервну симуляцію...', 'info');
        playLoop();
    }
}

function stopPlayLoop() {
    isPlaying = false;
    if (playTimerId !== null) {
        clearTimeout(playTimerId);
        playTimerId = null;
    }
}

elBtnPlay.addEventListener('click', startPlayLoop);

elBtnPause.addEventListener('click', () => {
    stopPlayLoop();
    logMsg('Симуляцію призупинено.', 'info');
});

elBtnStep.addEventListener('click', () => {
    stopPlayLoop();
    doStep();
});

elBtnStop.addEventListener('click', () => {
    initOrResetMachine();
});

elTextareaRules.addEventListener('change', () => {
    const rulesText = elTextareaRules.value;
    try {
        currentRules = RuleParser.parse(rulesText);
        renderRulesTable(currentRules);
        logMsg('Код правил успішно збережено та перекомпіловано.', 'success');
    } catch (e: any) {
        logMsg(`Помилка під час компіляції правил: ${e.message}`, 'error');
    }
});

if (elSelectPreset) {
    elSelectPreset.addEventListener('change', () => {
        const presetKey = elSelectPreset.value;
        const preset = PRESETS[presetKey];
        if (preset) {
            elInputInitialTape.value = preset.initialTape;
            elInputInitialState.value = preset.initialState;
            elInputAcceptStates.value = preset.acceptStates;
            elTextareaRules.value = preset.rules;
            
            logMsg(`Завантажено алгоритм: "${preset.name}"`, 'success');
            logMsg(`Опис: ${preset.description}`, 'info');
            
            initOrResetMachine();
        }
    });
}

elInputInitialTape.addEventListener('input', () => initOrResetMachine());
elInputInitialState.addEventListener('input', () => initOrResetMachine());
elInputAcceptStates.addEventListener('input', () => initOrResetMachine());

// Перша ініціалізація таблиці правил при запуску
currentRules = RuleParser.parse(elTextareaRules.value);
renderRulesTable(currentRules);
