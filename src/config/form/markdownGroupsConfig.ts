import {MarkdownGroup} from "@nextjs-shared/shared";

export const markdownGroups: MarkdownGroup[] = [
    {
        name: "TextFormatting",
        items: [
            {name: "Bold"},
            {name: "Italic"},
            {name: "Underline"},
            {name: "Strikethrough"},
            {name: "Subscript"},
            {name: "Superscript"},
        ],
    },
    {
        name: "ParagraphFormatting",
        items: [
            {name: "Heading1"},
            {name: "Heading2"},
            {name: "Heading3"},
            {name: "Heading4"},
            {name: "Heading5"},
            {name: "Heading6"},
            {name: "BulletedList"},
            {name: "NumberedList"},
        ],
    },
    {
        name: "MediaEmbed",
        items: [{name: "Image"}],
    },
    {
        name: "Alignment",
        items: [
            {name: "AlignLeft"},
            {name: "AlignCenter"},
            {name: "AlignRight"},
            {name: "AlignJustify"},
        ],
    },
];
