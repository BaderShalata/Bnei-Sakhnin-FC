---
version: 1
slug: 'lib-features-home-presentation-home-screen-dart'
primary_target: 'lib/features/home/presentation/home_screen.dart'
related_targets:
  [
    'lib/main.dart',
    'lib/features/matches/presentation/matches_screen.dart',
    'lib/features/news/presentation/news_feed_screen.dart',
    'lib/design_system/app_theme.dart',
  ]
---

## Scope and mode

The supporter app shell (header, five-destination navigation), the launch intro, the next-match
scoreboard and countdown (Matches tab and the top of News), and the app-wide theme. Operate:
supporters come to read and to do. The intro is the one authored Experience moment, and it plays
while the session restores rather than in front of it.

## Audience and job

Bnei Sakhnin supporters, Arabic first, at home between match days and in the Doha Stadium stand
on match nights and afternoons. Jobs: know when the next match is and how long until kick-off,
read the club's news, reach tickets, squad, fans and shop without hunting.

## Direction

Floodlight & Tifo (seed f7132474, chosen by the user as dealt, no steer, 2026-11-29). The stand
under floodlights: club red owns whole fields, lit rather than flat; tifo card mosaics carry the
intro and loading; numerals are floodlit scoreboard figures. Light (sunlit concrete) and dark
(stand at night) both ship; the system setting decides.

Memorable moment: the intro. Floodlights strike, tifo cards turn to form the horse, the horse
kicks the ball, the ball arcs into the crest, and the crest settles into its place in the header.

## Decisions

- Navigation goes from six destinations to five (News, Matches, Squad, Fans, Shop); Account moves
  to an avatar button at the header's end. Platform tab-bar limits on iOS and Android are five.
- Intro: full sequence on first launch after install or update, a short sequence afterwards; tap
  anywhere skips; Reduce Motion gets a crossfade.

## Unresolved

- Sign-in and register screens get restyled after the Continue with Apple / Google work lands.
- No image generation was available, so no comps were rendered; the build works from this brief.
