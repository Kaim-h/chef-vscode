// SPDX-License-Identifier: GPL-3.0-only
// General syntax roles derive from the palette foundation independently of Chef overrides.
const roles = {
  "comment": "comment",
  "string": "dry",
  "number": "number",
  "keyword": "section",
  "control": "flow",
  "operator": "instruction",
  "function": "recipe",
  "type": "utensil",
  "variable": "ingredient",
  "parameter": "liquid",
  "property": "ambiguous",
  "escape": "instruction",
  "regexp": "liquid",
  "tag": "section",
  "attribute": "liquid",
  "heading": "section",
  "foreground": "foreground",
  "invalid": "flow",
  "inserted": "ingredient",
  "changed": "number"
};
const rules = [
  [
    "comment",
    [
      "comment"
    ],
    "italic"
  ],
  [
    "string",
    [
      "string",
      "markup.inline.raw",
      "markup.fenced_code.block"
    ]
  ],
  [
    "number",
    [
      "constant.numeric",
      "constant.language",
      "constant.character",
      "constant.other.color",
      "constant.other",
      "variable.other.constant"
    ]
  ],
  [
    "keyword",
    [
      "keyword",
      "storage"
    ]
  ],
  [
    "control",
    [
      "keyword.control"
    ]
  ],
  [
    "operator",
    [
      "keyword.operator"
    ]
  ],
  [
    "function",
    [
      "entity.name.function",
      "support.function",
      "variable.function",
      "entity.name.function.decorator",
      "meta.function-call.generic",
      "entity.name.function.macro"
    ]
  ],
  [
    "type",
    [
      "entity.name.type",
      "entity.name.class",
      "support.type",
      "support.class",
      "entity.name.namespace",
      "entity.name.struct",
      "entity.name.interface"
    ]
  ],
  [
    "variable",
    [
      "variable",
      "variable.other",
      "variable.other.readwrite"
    ]
  ],
  [
    "parameter",
    [
      "variable.parameter",
      "variable.language"
    ]
  ],
  [
    "property",
    [
      "variable.other.property",
      "support.variable",
      "support.constant",
      "meta.object-literal.key",
      "support.type.property-name",
      "string.quoted.double.json support.type.property-name.json",
      "support.type.property-name.json",
      "support.type.property-name.css",
      "entity.other.attribute-name.id.css",
      "entity.other.attribute-name.class.css",
      "entity.name.tag.css"
    ]
  ],
  [
    "escape",
    [
      "constant.character.escape",
      "constant.other.placeholder",
      "constant.character.entity"
    ]
  ],
  [
    "regexp",
    [
      "string.regexp",
      "constant.regexp"
    ]
  ],
  [
    "tag",
    [
      "entity.name.tag"
    ]
  ],
  [
    "heading",
    [
      "markup.heading"
    ],
    "bold"
  ],
  [
    "attribute",
    [
      "entity.other.attribute-name",
      "markup.underline.link",
      "meta.decorator variable",
      "meta.decorator entity.name.function"
    ]
  ],
  [
    "function",
    [
      "markup.bold"
    ],
    "bold"
  ],
  [
    "property",
    [
      "markup.italic"
    ],
    "italic"
  ],
  [
    "foreground",
    [
      "markup.strikethrough"
    ],
    "strikethrough"
  ],
  [
    "invalid",
    [
      "invalid",
      "markup.deleted"
    ]
  ],
  [
    "inserted",
    [
      "markup.inserted"
    ]
  ],
  [
    "changed",
    [
      "markup.changed"
    ]
  ],
  [
    "comment",
    [
      "punctuation.definition.comment"
    ],
    "italic"
  ],
  [
    "string",
    [
      "punctuation.definition.string"
    ]
  ]
];
// Refine declaration hierarchy and mapping keys without touching Chef overrides.
rules.push(...[
  [
    "control",
    [
      "storage.modifier",
      "keyword.other.DML.sql",
      "keyword.other.DDL.sql",
      "keyword.other.create.sql"
    ]
  ],
  [
    "variable",
    [
      "storage.type",
      "source.cs keyword.type",
      "support.type.sql",
      "support.type.builtin.sql"
    ]
  ],
  [
    "variable",
    [
      "entity.name.tag.yaml",
      "meta.mapping.key.yaml string",
      "meta.mapping.key.yaml entity.name.tag.yaml"
    ]
  ]
]);
// Language-specific TextMate refinements; preserve shared and Chef rules.
rules.push(...[
  [
    "type",
    [
      "source.cpp entity.name.scope-resolution"
    ]
  ],
  [
    "number",
    [
      "variable.other.enummember.cpp"
    ]
  ],
  [
    "foreground",
    [
      "meta.interpolation.cs"
    ]
  ],
  [
    "escape",
    [
      "punctuation.definition.interpolation.begin.cs",
      "punctuation.definition.interpolation.end.cs"
    ]
  ],
  [
    "property",
    [
      "variable.other.object.property.cs"
    ]
  ],
  [
    "keyword",
    [
      "storage.modifier.java"
    ]
  ]
]);
const semantic = {
  "namespace": "type",
  "type": "type",
  "class": "type",
  "enum": "type",
  "interface": "type",
  "struct": "type",
  "typeParameter": "type",
  "parameter": "parameter",
  "variable": "variable",
  "property": "property",
  "enumMember": "number",
  "event": "function",
  "function": "function",
  "method": "function",
  "macro": "operator",
  "keyword": "keyword",
  "modifier": "control",
  "comment": "comment",
  "string": "string",
  "number": "number",
  "regexp": "regexp",
  "operator": "operator",
  "decorator": "function"
};
module.exports = { roles, rules, semantic };
