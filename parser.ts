import { Rule, Direction } from './turing-core';

export class RuleParser {
    /**
     * Регулярний вираз для валідації синтаксису правила.
     * Capture groups:
     * 1. Поточний стан
     * 2. Поточний символ
     * 3. Новий стан
     * 4. Новий символ
     * 5. Напрямок руху (L, R, N)
     */
    private static readonly RULE_REGEX = /^(\S+)\s+(\S+)\s*->\s*(\S+)\s+(\S+)\s+([LRN])$/;

    public static parse(input: string): Rule[] {
        const rules: Rule[] = [];
        const lines = input.split(/\r?\n/);

        for (let i = 0; i < lines.length; i++) {
            const originalLine = lines[i];
            const trimmedLine = originalLine.trim();

            const commentIndex = trimmedLine.indexOf('//');
            const codePart = (commentIndex !== -1 ? trimmedLine.slice(0, commentIndex) : trimmedLine).trim();

            if (codePart.length === 0) {
                continue;
            }

            const match = codePart.match(this.RULE_REGEX);

            if (!match) {
                throw new Error(`Помилка синтаксису в рядку ${i + 1}: '${originalLine.trim()}'. Очікуваний формат: 'Стан1 Символ1 -> Стан2 Символ2 L|R|N'`);
            }

            rules.push({
                currentState: match[1],
                currentSymbol: match[2],
                newState: match[3],
                newSymbol: match[4],
                direction: match[5] as Direction
            });
        }

        return rules;
    }
}
