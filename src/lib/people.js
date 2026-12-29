import { BGFun } from './bg.js';
// "Paul" is enough when only one Paul is known. `people` are the ones from BGFun.people that might be people.
export function match(input, people, who) {
  const w = who.trim().toLowerCase();
  if (!w) return null;
  const key = BGFun.personKey(input, who), exact = people.find((p) => p.key === key), some = people.filter((p) => p.sure && p.key.split(' ')[0] === w);
  return exact || (some.length === 1 ? some[0] : null);
}
