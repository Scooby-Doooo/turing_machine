export type Direction = 'L' | 'R' | 'N';

export interface Rule {
    currentState: string;
    currentSymbol: string;
    newState: string;
    newSymbol: string;
    direction: Direction;
}

export interface MachineState {
    headPosition: number;
    activeState: string;
    tape: Map<number, string>;
    isHalted: boolean;
    isAccepted: boolean;
    error?: string | null;
}

export class TuringMachine {
    private rules: Map<string, Rule>;
    private acceptStates: Set<string>;
    private tape: Map<number, string>;
    
    private headPosition: number;
    private currentState: string;
    private halted: boolean;
    private accepted: boolean;
    private error: string | null;
    
    public readonly blankSymbol: string;

    constructor(
        rules: Rule[],
        initialState: string,
        acceptStates: string[],
        initialTape: string[],
        blankSymbol: string = '_'
    ) {
        this.blankSymbol = blankSymbol;
        this.headPosition = 0;
        this.currentState = initialState;
        this.acceptStates = new Set(acceptStates);
        
        this.accepted = this.acceptStates.has(initialState);
        this.halted = this.accepted;
        this.error = null;

        this.tape = new Map();
        for (let i = 0; i < initialTape.length; i++) {
            this.tape.set(i, initialTape[i]);
        }

        this.rules = new Map();
        for (const rule of rules) {
            const key = this.getRuleKey(rule.currentState, rule.currentSymbol);
            this.rules.set(key, rule);
        }
    }

    private getRuleKey(state: string, symbol: string): string {
        return `${state}|${symbol}`;
    }

    public getMachineState(): MachineState {
        return {
            headPosition: this.headPosition,
            activeState: this.currentState,
            tape: new Map(this.tape),
            isHalted: this.halted,
            isAccepted: this.accepted,
            error: this.error
        };
    }

    public step(): MachineState {
        if (this.halted) {
            return this.getMachineState();
        }

        const currentSymbol = this.tape.get(this.headPosition) ?? this.blankSymbol;
        const ruleKey = this.getRuleKey(this.currentState, currentSymbol);
        const rule = this.rules.get(ruleKey);

        if (!rule) {
            this.halted = true;
            this.error = `Відсутнє правило для стану '${this.currentState}' та символу '${currentSymbol}'`;
            return this.getMachineState();
        }

        if (rule.newSymbol === this.blankSymbol) {
            this.tape.delete(this.headPosition);
        } else {
            this.tape.set(this.headPosition, rule.newSymbol);
        }

        this.currentState = rule.newState;

        if (rule.direction === 'L') {
            this.headPosition--;
        } else if (rule.direction === 'R') {
            this.headPosition++;
        }

        if (this.acceptStates.has(this.currentState)) {
            this.accepted = true;
            this.halted = true;
        }

        return this.getMachineState();
    }
}
