// Scale the System: a tiny capacity model. Numbers are round on purpose: the point is which part
// runs out first, not exact throughput. Kept apart from the component so it can be tested.
export interface Design { servers: number; lb: boolean; cache: boolean; replicas: number; queue: boolean; cdn: boolean }
export interface Level {
  name: string; story: string; reads: number; writes: number; writePeak: number; statics: number;
  hit: number; failOne: boolean; budget: number; lesson: string; learn: string;
}
export const COST = { server: 10, lb: 5, cache: 8, replica: 15, queue: 6, cdn: 4 };
export const CAP = { server: 500, db: 800, cache: 50_000 };
export const MAX = { servers: 12, replicas: 4 };
export const START: Design = { servers: 1, lb: false, cache: false, replicas: 0, queue: false, cdn: false };

export const LEVELS: Level[] = [
  { name: 'Launch day', story: 'Your app goes live. A few hundred people visit.', reads: 300, writes: 20, writePeak: 20, statics: 50, hit: 0.9, failOne: false, budget: 15,
    lesson: '/system-design/back-of-the-envelope-estimates/', learn: 'One server and one database is a fine start. Don’t build for traffic you don’t have.' },
  { name: 'Featured on a blog', story: 'Traffic triples overnight. One server tops out at 500 requests a second.', reads: 760, writes: 30, writePeak: 30, statics: 120, hit: 0.9, failOne: false, budget: 30,
    lesson: '/system-design/load-balancers/', learn: 'Scale out: more servers, plus a load balancer to spread requests. Without one, extra servers get no traffic.' },
  { name: 'Hot product pages', story: 'Everyone reads the same pages. The database is sweating.', reads: 3000, writes: 100, writePeak: 100, statics: 300, hit: 0.9, failOne: false, budget: 90,
    lesson: '/system-design/cache-write-strategies/', learn: 'A cache answers repeated reads from memory, so 90% of reads never reach the database. Far cheaper than more database copies.' },
  { name: 'Photo gallery', story: 'Pages now carry lots of images and scripts.', reads: 2000, writes: 100, writePeak: 100, statics: 12000, hit: 0.9, failOne: false, budget: 75,
    lesson: '/system-design/dns-and-cdns/', learn: 'Static files (images, JS, CSS) belong on a CDN, close to users. Your servers never see those requests.' },
  { name: 'Flash sale', story: 'At noon everyone checks out at once: writes spike to 1,500 a second, averaging 300.', reads: 2000, writes: 300, writePeak: 1500, statics: 400, hit: 0.9, failOne: false, budget: 105,
    lesson: '/system-design/message-queues/', learn: 'A queue absorbs the spike: servers drop orders in it and the database works through them at a steady pace.' },
  { name: 'Personal feeds + a crash', story: 'Every user sees a different feed (cache hits drop to 50%), and one app server will die mid-launch.', reads: 4000, writes: 200, writePeak: 200, statics: 1000, hit: 0.5, failOne: true, budget: 170,
    lesson: '/system-design/replication/', learn: 'When the cache can’t absorb reads, add read replicas. And keep a spare server behind the load balancer so one crash doesn’t take you down.' },
];

export const cost = (d: Design) => d.servers * COST.server + (d.lb ? COST.lb : 0) + (d.cache ? COST.cache : 0) + d.replicas * COST.replica + (d.queue ? COST.queue : 0) + (d.cdn ? COST.cdn : 0);

export interface Load { app: number; cache: number; primary: number; replica: number; serving: number; appRps: number; dbReads: number; dbWrites: number }

export function simulate(d: Design, l: Level): Load {
  const alive = Math.max(0, d.servers - (l.failOne ? 1 : 0));
  const serving = d.lb ? alive : Math.min(alive, 1) * (l.failOne && d.servers >= 1 ? 0 : 1);
  const appRps = l.reads + l.writePeak + (d.cdn ? l.statics * 0.02 : l.statics);
  const app = serving ? appRps / (serving * CAP.server) : Infinity;
  const dbReads = d.cache ? l.reads * (1 - l.hit) : l.reads;
  const dbWrites = d.queue ? l.writes : l.writePeak;
  const perNode = dbReads / (1 + d.replicas);
  return {
    app, serving, appRps, dbReads, dbWrites,
    cache: d.cache ? l.reads / CAP.cache : 0,
    primary: (perNode + dbWrites) / CAP.db,
    replica: d.replicas ? perNode / CAP.db : 0,
  };
}

export function verdict(d: Design, l: Level): { ok: boolean; problems: string[] } {
  const s = simulate(d, l), p: string[] = [];
  if (!s.serving) p.push(l.failOne && !d.lb ? 'The server that took all the traffic crashed, and nothing sent users to the others. Add a load balancer and a spare server.' : 'No server is taking traffic.');
  else if (s.app > 1) p.push(d.servers > 1 && !d.lb ? `Your extra servers sit idle: without a load balancer all ${Math.round(s.appRps)} requests/s hit one server.` : `App servers are at ${Math.round(s.app * 100)}%. ${Math.round(s.appRps)} requests/s need ${Math.ceil(s.appRps / CAP.server)} working servers${l.failOne ? ' (plus one spare for the crash)' : ''}${l.statics > 2000 && !d.cdn ? ', or get the static files off them' : ''}.`);
  if (s.primary > 1) p.push(`The database primary is at ${Math.round(s.primary * 100)}%: ${Math.round(s.dbReads)} reads/s and ${Math.round(s.dbWrites)} writes/s, but it handles ${CAP.db}.${!d.cache ? ' Repeated reads could come from a cache.' : ''}${!d.queue && l.writePeak > l.writes ? ' The write spike could wait in a queue.' : ''}`);
  if (s.replica > 1) p.push(`Read replicas are at ${Math.round(s.replica * 100)}%.`);
  const c = cost(d);
  if (c > l.budget) p.push(`The bill is $${c} a month, over the $${l.budget} budget. Remove what this level doesn’t need.`);
  return { ok: p.length === 0, problems: p };
}
