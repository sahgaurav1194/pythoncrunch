// Scope Escape: LEGB, global/nonlocal, closures and late binding. Data: src/generated/games/scope-escape.json.
import data from '../../generated/games/scope-escape.json';
import PredictGame, { type Level } from './PredictGame';

export default function ScopeEscape() {
  return <PredictGame slug="scope-escape" levels={data.levels as unknown as Level[]} />;
}
