import { CotPoint } from './cot-point.model';
import { XmlNode } from './xml-node.model';

export type CotRoot = 'a' | 'b' | 'r' | 'c' | 'x';

export type CotAffiliation =
  'p' | 'u' | 'a' | 'f' | 'n' | 's' | 'h' | 'j' | 'k' | 'o' | 'x';

export type CotBattleDimension = 'P' | 'A' | 'G' | 'S' | 'U' | 'X';

export type CotHow =
  'm-g' | 'm-s' | 'm-f' | 'm-c' | 'm-i' | 'h-e' | 'h-g' | 'h-c';

export interface CotType {
  root: CotRoot;
  affiliation?: CotAffiliation;
  battleDimension?: CotBattleDimension;
  functionCode?: string;
}

export interface CotEvent {
  version: '2.0';
  uid: string;
  type: CotType;
  time: string;
  start: string;
  stale: string;
  how: CotHow;
  opex?: string;
  qos?: string;
  access?: string;
  point: CotPoint;
  detail: XmlNode[];
}
