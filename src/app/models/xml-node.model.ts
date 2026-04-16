export interface XmlAttribute {
  key: string;
  value: string;
}

export interface XmlNode {
  tagName: string;
  attributes: XmlAttribute[];
  textContent?: string;
  children: XmlNode[];
}
