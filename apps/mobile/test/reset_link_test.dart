import 'package:flutter_test/flutter_test.dart';
import 'package:sakhnin_mobile/features/auth/data/reset_link.dart';

/// Getting the token out of whatever somebody pasted.
///
/// This is the difference between a reset that works and one that sends a supporter back to
/// their inbox to try a different selection. Every case below is something a real person
/// plausibly pastes, and the whole point of the function is that it does not care which.
void main() {
  const token = 'SFTyfZo4ZWSOXGORab12CDefGH34ijKLmnOP56qrST';

  group('a pasted link', () {
    test('yields the token', () {
      expect(
        extractResetToken('https://sakhninfc.com/reset-password?token=$token'),
        token,
      );
    });

    test('survives a full stop at the end of a sentence', () {
      // Mail clients linkify a URL and people select the sentence around it.
      expect(
        extractResetToken('https://sakhninfc.com/reset-password?token=$token.'),
        token,
      );
    });

    test('survives angle brackets', () {
      // Plain-text mail clients wrap URLs in them.
      expect(
        extractResetToken(
          '<https://sakhninfc.com/reset-password?token=$token>',
        ),
        token,
      );
    });

    test('survives surrounding whitespace and newlines', () {
      expect(
        extractResetToken(
          '\n  https://sakhninfc.com/reset-password?token=$token  \n',
        ),
        token,
      );
    });

    test('reads a token that is not the only query parameter', () {
      expect(
        extractResetToken(
          'https://sakhninfc.com/reset-password?lang=ar&token=$token',
        ),
        token,
      );
    });

    test('falls back to a pattern match when the URL will not parse', () {
      // A line break inserted mid-URL by a mail client. The token is still there and is still
      // what somebody meant to send.
      expect(
        extractResetToken('https://sakhnin fc.com/reset-password?token=$token'),
        token,
      );
    });
  });

  group('a bare token', () {
    test('is taken as it is', () {
      expect(extractResetToken(token), token);
    });

    test('survives a stray space from a double-tap selection', () {
      expect(extractResetToken('  $token '), token);
    });
  });

  group('anything else', () {
    test('is refused rather than sent to the server', () {
      // Null leaves the button disabled. Sending a fragment would produce "that reset link is
      // not valid", which is true and unhelpful — the link was fine, the selection was not.
      expect(extractResetToken(''), isNull);
      expect(extractResetToken('   '), isNull);
      expect(extractResetToken('hello'), isNull);
      expect(extractResetToken('short'), isNull);
    });

    test('refuses half a token', () {
      // Nineteen characters — one short of the floor. A fragment of a real token looks
      // exactly like this, and it is worth catching before the round trip.
      expect(extractResetToken('SFTyfZo4ZWSOXGORab1'), isNull);
    });

    test(
      'refuses an email address, which is the other thing people paste here',
      () {
        expect(extractResetToken('supporter@example.com'), isNull);
      },
    );
  });
}
