export const maxMapBytes = 64 * 1024;
export const zones = ['Web', 'Services', 'Data', 'External'] as const;
export type MapGroup = {id:string; name:string};
export type Module = { id: string; name: string; zone: string; weight: number; note: string; source: string };
export type Connection = { from: string; to: string; note: string; source: string };
export type FlowView = { id:string; name:string; links:string[] };
type MapContent = { name:string; revision:string; nodes:Module[]; links:Connection[]; views?:FlowView[] };
export type MapFile = MapContent & ({version:1} | {version:2; groups:MapGroup[]});
export const mapGroups = (file:MapFile): MapGroup[] => file.version===2 ? file.groups : zones.map(zone=>({id:zone,name:zone.toUpperCase()}));
const record = (v: unknown, keys: string[], label: string): Record<string, unknown> => {
  if (!v || typeof v !== 'object' || Array.isArray(v) ||
    Object.keys(v).length !== keys.length || keys.some(k => !Object.hasOwn(v, k))) {
    throw new Error(label + ' must contain exactly: ' + keys.join(', ') + '.');
  }
  return v as Record<string, unknown>;
};
const label = (v: unknown, max: number, field: string): string => {
  if (typeof v !== 'string' || !v.trim() || v.length > max || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)) {
    throw new Error(field + ' must be a single line of 1 to ' + max + ' characters.');
  }
  return v.trim();
};
const id = (v:unknown, field:string) => {
  if (typeof v !== 'string' || !/^[a-z][a-z0-9-]{0,35}$/.test(v)) throw new Error(field + ' must be a lowercase ID, e.g. cart-service.');
  return v;
};
const path = (v: unknown, field: string) => {
  const value = label(v, 240, field);
  const [file, lines, ...rest] = value.split('#');
  if (rest.length || (lines !== undefined && !/^L[1-9]\d*(?:-L[1-9]\d*)?$/.test(lines)) ||
    /[:\\?%]/.test(file) || file.split('/').some(p => !p || p === '.' || p === '..')) {
    throw new Error(field + ' must be a repository-relative file path, optionally with #L1-L2.');
  }
  return value;
};
export function parseMap(raw: string): MapFile {
  if (new TextEncoder().encode(raw).length > maxMapBytes) throw new Error('Choose a map file no larger than 64 KB.');
  let input: unknown;
  try { input = JSON.parse(raw.replace(/^\uFEFF/, '')); } catch { throw new Error('This file is not valid JSON.'); }
  const keys = ['version','name','revision','nodes','links'];
  if (input && typeof input === 'object' && Object.hasOwn(input,'views')) keys.push('views');
  const version = input && typeof input==='object' && 'version' in input ? input.version : undefined;
  if (version!==1 && version!==2) throw new Error('Unsupported map version. Use version 1 or 2.');
  if (version===2) keys.push('groups');
  const root = record(input, keys, 'Map');
  const name = label(root.name, 80, 'Map name');
  if (typeof root.revision !== 'string' || !/^[0-9a-f]+$/i.test(root.revision) || ![40,64].includes(root.revision.length) || /\s/.test(root.revision)) {
    throw new Error('Map revision must be a full Git commit hash.');
  }
  if (!Array.isArray(root.nodes) || root.nodes.length < 1 || root.nodes.length > 12) throw new Error('Include 1 to 12 modules.');
  if (!Array.isArray(root.links) || root.links.length > 30) throw new Error('Include up to 30 connections.');
  let groups:MapGroup[]|undefined;
  const groupIds=new Set<string>();
  if (version===2) {
    if (!Array.isArray(root.groups)||root.groups.length<1||root.groups.length>12) throw new Error('Include 1 to 12 groups.');
    const names=new Set<string>();
    groups=root.groups.map((value,i)=>{
      const field='Group '+(i+1);
      const group=record(value,['id','name'],field);
      const key=id(group.id,field+' ID');
      const name=label(group.name,32,field+' name');
      const normalized=name.normalize('NFKC').toLowerCase();
      if(groupIds.has(key)) throw new Error('Duplicate group ID: '+key+'.');
      if(names.has(normalized)) throw new Error('Duplicate group name: '+name+'.');
      groupIds.add(key); names.add(normalized);
      return {id:key,name};
    });
  }
  const ids = new Set<string>();
  const nodes: Module[] = root.nodes.map((value, i) => {
    const field = 'Module ' + (i + 1);
    const n = record(value, ['id','name','zone','weight','note','source'], field);
    const key = id(n.id, field + ' ID');
    if (ids.has(key)) throw new Error('Duplicate module ID: ' + key + '.');
    ids.add(key);
    const zone = typeof n.zone==='string' && (groups ? groupIds.has(n.zone) : zones.some(z=>z===n.zone)) ? n.zone : undefined;
    if (!zone) throw new Error(field + (groups ? ' must reference a declared group.' : ' zone must be Web, Services, Data or External.'));
    if (typeof n.weight !== 'number' || !Number.isInteger(n.weight) || n.weight < 1 || n.weight > 3) throw new Error(field + ' weight must be 1, 2 or 3.');
    return {id:key, name:label(n.name, 36, field + ' name'), zone, weight:n.weight,
      note:label(n.note, 240, field + ' description'), source:path(n.source, field + ' evidence')};
  });
  if (groups) {
    const used=new Set(nodes.map(n=>n.zone));
    for(const group of groups) if(!used.has(group.id)) throw new Error('Group has no modules: '+group.id+'.');
  }
  const pairs = new Set<string>();
  const links: Connection[] = root.links.map((value, i) => {
    const field = 'Connection ' + (i + 1);
    const e = record(value, ['from','to','note','source'], field);
    const from = id(e.from, field + ' origin'), to = id(e.to, field + ' destination');
    if (from === to || !ids.has(from) || !ids.has(to)) throw new Error(field + ' must connect two different modules in this map.');
    const pair = from + ':' + to;
    if (pairs.has(pair)) throw new Error('Duplicate connection: ' + from + ' to ' + to + '.');
    pairs.add(pair);
    return {from,to,note:label(e.note, 240, field + ' description'),source:path(e.source, field + ' evidence')};
  });
  let views: FlowView[] | undefined;
  if (Object.hasOwn(root,'views')) {
    if (!Array.isArray(root.views) || root.views.length < 1 || root.views.length > 6) throw new Error('Include 1 to 6 flow views.');
    const viewIds = new Set<string>();
    views = root.views.map((value,i) => {
      const field = 'View ' + (i+1);
      const view = record(value,['id','name','links'],field);
      const key = id(view.id,field + ' ID');
      if (viewIds.has(key)) throw new Error('Duplicate view ID: ' + key + '.');
      viewIds.add(key);
      if (!Array.isArray(view.links) || !view.links.length || view.links.length > 10) throw new Error(field + ' needs 1 to 10 connections.');
      const chosen = new Set<string>();
      for (const pair of view.links) {
        if (typeof pair !== 'string' || !pairs.has(pair) || chosen.has(pair))
          throw new Error(field + ' must reference distinct existing connections using from:to.');
        chosen.add(pair);
      }
      return {id:key,name:label(view.name,48,field + ' name'),links:[...chosen]};
    });
  }
  const content={name,revision:root.revision.toLowerCase(),nodes,links,...(views ? {views} : {})};
  return groups ? {version:2,...content,groups} : {version:1,...content};
}
