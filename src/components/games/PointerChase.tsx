// Pointer Chase: names, objects and aliasing. Data: src/generated/games/pointer-chase.json.
import data from '../../generated/games/pointer-chase.json';
import PredictGame, { type Level } from './PredictGame';

export default function PointerChase() {
  return <PredictGame slug="pointer-chase" levels={data.levels as unknown as Level[]} />;
}
