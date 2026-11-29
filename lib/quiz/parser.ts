import { emptyQuestions, emptyTranslation, type Translation } from "./schema";

type Block = { number?: number; lines: string[] };
const heading = /^(?:Lower|Upper)\s+Grades?\b.*$/i;
const numbered = /^([1-4])[.)]\s*(.*)$/;
const option = /^([①②③])\s*(.*)$/;
const answer = /^(?:정답|Answer)\s*[:：]\s*([①②③1-3])/i;
const explanation = /^(?:해설|Explanation)\s*[:：]?\s*(.*)$/i;

function blocksFrom(source: string) {
  const lines = source.replace(/\r\n?/g, "\n").split("\n").map((line) => line.trim());
  const blocks: Block[] = [];
  let current: Block | undefined;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (/^(?:한국어|English)\s*[:：]?$/i.test(line)) continue;
    const number = line.match(numbered);
    const next = lines.slice(index + 1).find(Boolean) ?? "";
    const bareQuestion = !number && !heading.test(line) && !answer.test(line) && !explanation.test(line) && !option.test(line)
      && line !== "" && /^①/.test(next) && current?.lines.some((item) => explanation.test(item));
    if (number || heading.test(line) || bareQuestion) {
      current = { number: number ? Number(number[1]) : undefined, lines: [] };
      blocks.push(current);
      const content = number ? number[2] : line;
      if (!heading.test(content)) current.lines.push(content);
    } else if (line || current) {
      if (!current) { current = { lines: [] }; blocks.push(current); }
      current.lines.push(line);
    }
  }
  return blocks.filter((block) => block.number || block.lines.some(Boolean));
}

function parseBlock(block: Block): Translation {
  const result = emptyTranslation();
  let target: "question" | "explanation" | number = "question";
  for (const line of block.lines) {
    const a = line.match(answer), e = line.match(explanation), o = line.match(option);
    if (a) { result.answer = "①②③".includes(a[1]) ? "①②③".indexOf(a[1]) + 1 : Number(a[1]); target = -1; }
    else if (e) { target = "explanation"; result.explanation = e[1]; }
    else if (o && target !== "explanation") { target = "①②③".indexOf(o[1]); result.options[target] = o[2]; }
    else if (typeof target === "number") { if (target >= 0) result.options[target] += `\n${line}`; }
    else result[target] += `${result[target] ? "\n" : ""}${line}`;
  }
  result.question = result.question.trim();
  result.explanation = result.explanation.trim();
  result.options = result.options.map((value) => value.trim()) as Translation["options"];
  return result;
}

function place(source: string, language: string) {
  const blocks = blocksFrom(source);
  const output = Array.from({ length: 4 }, emptyTranslation);
  const warnings: string[] = [];
  const numbers = blocks.flatMap((block) => block.number ? [block.number] : []);
  const repeated = new Set(numbers).size !== numbers.length;
  if (blocks.length === 4 && (repeated || numbers.length === 0)) {
    blocks.forEach((block, index) => { output[index] = parseBlock(block); });
    if (repeated) warnings.push(`${language}: 반복된 번호를 네 블록의 순서로 배치했습니다. 미리보기를 확인하세요.`);
    return { output, warnings };
  }
  if (repeated) {
    warnings.push(`${language}: 번호가 반복되고 네 블록이 완성되지 않아 대응이 불명확합니다. 원문 번호를 1–4로 수정해 다시 불러오세요.`);
    return { output, warnings };
  }
  blocks.forEach((block) => { if (block.number) output[block.number - 1] = parseBlock(block); });
  // Only fill unnumbered runs if their numbered anchors leave exactly that many slots.
  let start = 0;
  while (start < blocks.length) {
    if (blocks[start].number) { start++; continue; }
    let end = start;
    while (end < blocks.length && !blocks[end].number) end++;
    const lower = start ? blocks[start - 1].number! : 0;
    const upper = end < blocks.length ? blocks[end].number! : 5;
    if (upper - lower - 1 === end - start) {
      for (let i = start; i < end; i++) output[lower + i - start] = parseBlock(blocks[i]);
    } else warnings.push(`${language}: 번호 없는 블록의 위치가 불명확합니다. 원문에 번호를 넣어 주세요. 뒤 문항은 이동하지 않았습니다.`);
    start = end;
  }
  if (blocks.length > 4) warnings.push(`${language}: 네 문항을 초과합니다. 원문을 확인하세요.`);
  return { output, warnings };
}

export function parseQuiz(ko: string, en: string) {
  const korean = place(ko, "한국어"), english = place(en, "English");
  const questions = emptyQuestions().map((_, index) => ({ ko: korean.output[index], en: english.output[index] }));
  return { questions, warnings: [...korean.warnings, ...english.warnings] };
}
