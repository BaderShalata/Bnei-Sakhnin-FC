import { describe, expect, it } from 'vitest';

import {
  cleanSlug,
  sitePost,
  siteStory,
  storySlug,
  storyText,
  type SitePostRow,
} from './club-site-news';

describe('news', () => {
  const ARABIC = 'سخنين تفوز على هبوعيل حيفا';
  const HEBREW = 'סכנין ניצחה את הפועל חיפה';
  const ENGLISH = 'Sakhnin beat Hapoel Haifa';
  const row: SitePostRow = {
    id: '0b6c1c5e-62b1-4a54-9a5e-6f1a1d3b9c11',
    slugKey: 'sakhnin-beat-hapoel-haifa',
    title: { ara: ARABIC, heb: HEBREW, eng: ENGLISH },
    summary: { ara: 'فوز مستحق', heb: 'ניצחון מגיע', eng: 'A deserved win' },
    content: {
      ara: 'الفقرة الأولى.\n\nالفقرة الثانية.',
      heb: 'פסקה ראשונה.\n\nפסקה שנייה.',
      eng: 'First paragraph.\n\nSecond paragraph.',
    },
    isFeatured: true,
    publishedAt: new Date('2026-12-10T18:00:00Z'),
    createdAt: new Date('2026-12-10T17:00:00Z'),
    heroImageUrl: null,
    heroMediaUrl: 'https://media-1.sakhninfc.com/media/image/2026/12/10/cover.jpg',
    categoryKey: 'news',
    categoryName: { ara: 'أخبار', heb: 'חדשות', eng: 'News' },
  };

  it('turns a published story into an article in each language it is written in', () => {
    expect(sitePost(row)).toEqual({
      ref: 'club-site:post:0b6c1c5e-62b1-4a54-9a5e-6f1a1d3b9c11',
      slug: 'sakhnin-beat-hapoel-haifa',
      translations: {
        ar: { title: ARABIC, summary: 'فوز مستحق', body: 'الفقرة الأولى.\n\nالفقرة الثانية.' },
        he: { title: HEBREW, summary: 'ניצחון מגיע', body: 'פסקה ראשונה.\n\nפסקה שנייה.' },
        en: {
          title: ENGLISH,
          summary: 'A deserved win',
          body: 'First paragraph.\n\nSecond paragraph.',
        },
      },
      titles: { ar: ARABIC, he: HEBREW, en: ENGLISH },
      isFeatured: true,
      publishedAt: new Date('2026-12-10T18:00:00Z'),
      category: { slug: 'news', names: { ar: 'أخبار', he: 'חדשות', en: 'News' } },
      coverSources: [row.heroMediaUrl],
    });
  });

  it('leaves out a language whose title is written in another one, and a summary likewise', () => {
    const story = sitePost({
      ...row,
      title: { ara: HEBREW, heb: HEBREW, eng: ENGLISH },
      summary: { heb: 'ניצחון מגיע', eng: 'ניצחון מגיע' },
    });
    expect(Object.keys(story!.translations)).toEqual(['he', 'en']);
    expect(story!.translations.en!.summary).toBeNull();
    expect(story!.titles).toEqual({ he: HEBREW, en: ENGLISH });
  });

  it('leaves out a story with no title the app can show', () => {
    expect(sitePost({ ...row, title: { ara: ' ', eng: '' } })).toBeNull();
    expect(sitePost({ ...row, title: null })).toBeNull();
  });

  it('reads the summary as the text when a language has no text, as the website card does', () => {
    const story = sitePost({ ...row, content: { ara: 'نص' } });
    expect(story!.translations.ar!.body).toBe('نص');
    expect(story!.translations.en!.body).toBe('A deserved win');
    expect(sitePost({ ...row, content: null, summary: null })!.translations.en!.body).toBe('');
  });

  it('dates a story by its publication, or its creation when it has none', () => {
    expect(sitePost({ ...row, publishedAt: null })!.publishedAt).toEqual(row.createdAt);
  });

  it("takes the editors' own picture address first, as the website does, https only", () => {
    const own = 'https://media-1.sakhninfc.com/own.jpg';
    expect(sitePost({ ...row, heroImageUrl: own })!.coverSources).toEqual([
      own,
      row.heroMediaUrl,
    ]);
    expect(
      sitePost({ ...row, heroImageUrl: 'http://example.com/a.jpg', heroMediaUrl: null })!
        .coverSources,
    ).toEqual([]);
  });

  it('files a story with no category under none', () => {
    expect(sitePost({ ...row, categoryKey: null })!.category).toBeNull();
  });
});

describe('storySlug', () => {
  const id = '0b6c1c5e-62b1-4a54-9a5e-6f1a1d3b9c11';

  it("uses the website's key, then the English title, then the website's id", () => {
    expect(storySlug({ id, slugKey: 'Season-Opener 2026', title: null })).toBe(
      'season-opener-2026',
    );
    expect(storySlug({ id, slugKey: 'افتتاح-الموسم', title: { eng: 'Season opener' } })).toBe(
      'season-opener',
    );
    expect(storySlug({ id, slugKey: null, title: { ara: 'افتتاح الموسم' } })).toBe(
      'news-0b6c1c5e62b1',
    );
  });

  it("keeps the website's key whole, as in the story's address on the website", () => {
    // The website's drafted match reports, as its admin keys them.
    const key = 'ai-match-report-b9ea3e30-89de-4e0b-af46-03205fa194c0';
    expect(storySlug({ id, slugKey: key, title: null })).toBe(key);
  });

  it('cuts a long title between words, and is always a slug the admin accepts', () => {
    const title =
      'Ten-man Bnei Sakhnin hold Hapoel Tel Aviv to a draw at Doha Stadium, and keep a clean ' +
      'sheet through to the final whistle in Round 13';
    const slug = storySlug({ id, slugKey: null, title: { eng: title } });
    expect(slug).toBe(
      'ten-man-bnei-sakhnin-hold-hapoel-tel-aviv-to-a-draw-at-doha-stadium-and-keep-a-clean-sheet-through',
    );
    expect(slug.length).toBeLessThanOrEqual(100);
    expect(slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(storySlug({ id, slugKey: 'a'.repeat(120), title: null })).toBe('a'.repeat(100));
  });
});

describe('cleanSlug', () => {
  it('drops accents and other scripts, and never ends on a hyphen', () => {
    expect(cleanSlug('Saná Gomes — Be’er Sheva!', 100)).toBe('sana-gomes-be-er-sheva');
    expect(cleanSlug('أخبار الفريق', 60)).toBe('');
    expect(cleanSlug('team-news-', 60)).toBe('team-news');
  });
});

describe('storyText', () => {
  it('keeps the words of Markdown and drops its marks', () => {
    const markdown = [
      '## The match',
      '',
      'A **great** win, *well* earned. See [the table](https://sakhninfc.com/table).',
      '',
      '> What a night',
      '',
      '- Goals: 2',
      '* Cards: 1',
      '',
      '---',
      '',
      'Tickets &amp; parking: 50&nbsp;₪ \\*each\\*',
    ].join('\n');
    expect(storyText(markdown)).toBe(
      [
        'The match',
        '',
        'A great win, well earned. See the table.',
        '',
        'What a night',
        '',
        '• Goals: 2\n• Cards: 1',
        '',
        'Tickets & parking: 50 ₪ *each*',
      ].join('\n'),
    );
  });

  it("leaves out the pictures inside a story, in the website editor's form too", () => {
    const markdown =
      'Before.\n![Fans](<https://media-1.sakhninfc.com/a.jpg>)\n![](https://x.test/b.jpg)\nAfter.';
    expect(storyText(markdown)).toBe('Before.\n\nAfter.');
  });

  it("turns the website's drafted match reports, HTML on one line, into paragraphs", () => {
    expect(storyText('<p>First &lt;half&gt;.</p><p>Second half.</p>')).toBe(
      'First <half>.\n\nSecond half.',
    );
    expect(storyText('<ul><li>One</li><li>Two</li></ul>')).toBe('• One\n• Two');
  });

  it('leaves out what the website never shows: comments, and what scripts and styles hold', () => {
    // Notes the website's editors leave each other.
    expect(storyText('<!-- internal: embargoed until Friday -->\nPublic text')).toBe(
      'Public text',
    );
    expect(storyText('<!--\nnote for editors only\n-->\nPublic text')).toBe('Public text');
    expect(storyText('Public text<!-- never closed\nstill hidden')).toBe('Public text');
    expect(storyText('<script>\nalert(document.cookie)\n</script>\n\nHello')).toBe('Hello');
    expect(storyText('<SCRIPT type="text/javascript">x()</Script>Hi')).toBe('Hi');
    expect(storyText('<style>p{color:red}</style>Hi')).toBe('Hi');
  });

  it('takes out a tag written over several lines, but nothing across a paragraph', () => {
    expect(
      storyText('<img\nsrc="https://evil.example/x.png"\nonerror="alert(1)">\nAfter'),
    ).toBe('After');
    expect(storyText('Score <a lot\n\n> What a night')).toBe('Score <a lot\n\nWhat a night');
  });

  it('keeps the text of a link whose address has parentheses, and nothing of the address', () => {
    expect(
      storyText('Read [Sakhnin](https://en.wikipedia.org/wiki/Sakhnin_(city)) today'),
    ).toBe('Read Sakhnin today');
    expect(storyText('[click](javascript:alert(1))')).toBe('click');
    expect(storyText('Before.\n![Crest](https://x.test/crest_(2026).png)\nAfter.')).toBe(
      'Before.\n\nAfter.',
    );
  });

  it('keeps the text of a reference link, and leaves out the line that gives its address', () => {
    const markdown = [
      'See [the club][1] and [the table][].',
      '![Crest][crest]',
      '',
      '[1]: https://evil.example/',
      '[The  Table]: <https://sakhninfc.com/table> "The table"',
      '[crest]: https://x.test/crest.png',
    ].join('\n');
    expect(storyText(markdown)).toBe('See the club and the table.');
    // With no address given for it, it is not a link: shown as typed, as the website shows it.
    expect(storyText('[Note]: this is important, [see][2].')).toBe(
      '[Note]: this is important, [see][2].',
    );
  });

  it('shows an address in angle brackets as the website does', () => {
    expect(
      storyText('Tickets: <https://tickets.sakhninfc.com> or <info@sakhninfc.com>.'),
    ).toBe('Tickets: https://tickets.sakhninfc.com or info@sakhninfc.com.');
  });

  it('keeps an Arabic story as it is, and its paragraphs apart', () => {
    expect(storyText('الشوط الأول.\r\n\r\n\r\n\r\nالشوط الثاني.')).toBe(
      'الشوط الأول.\n\nالشوط الثاني.',
    );
  });

  it('reads each language of a story, leaving out the blank ones', () => {
    expect(siteStory({ ara: '**نص**', heb: '  ', eng: 3 })).toEqual({ ar: 'نص' });
    expect(siteStory(null)).toEqual({});
  });
});
