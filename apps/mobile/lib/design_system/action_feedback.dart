// The framework's bundled Material library is deprecated in favour of package:material_ui.
// Every file in the app still imports it, and the move is one app-wide change rather than
// a file at a time, so this file follows its neighbours (as floodlight.dart does).
// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../core/api/api_exception.dart';
import '../core/api/api_exception_l10n.dart';

/// Tells the supporter that an action did not take effect.
///
/// The optimistic write paths all roll their change back correctly when the server refuses
/// — the follow button un-presses, the removed row returns, the switch flips back. Two of
/// the three then said **nothing at all**, which leaves the supporter watching the app undo
/// what they just did for no stated reason. The reasonable conclusion is that the tap did
/// not register, so they tap again, and again.
///
/// A rollback is only honest if it is accompanied by the reason. That was already the
/// argument for rolling back in the first place — leaving the control where they put it
/// while the server disagrees means they believe something untrue — and it applies just as
/// much to saying why.
///
/// `localizedMessage` rather than `ApiException.message`: the messages the client
/// synthesises for transport failures are hardcoded English, so showing the raw text puts
/// "No connection. Check your network" in front of an Arabic-speaking supporter.
void showActionFailed(BuildContext context, ApiException error) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  // No Scaffold above this widget is a programming error, not a runtime one worth crashing
  // a supporter's app over — the rollback has already happened either way.
  if (messenger == null) return;

  messenger
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        // A SnackBar and not a bare overlay, because Material already wraps it in a live
        // region — and being announced is the point here. The visible change is a control
        // moving *back*, which a screen reader user has no way to notice otherwise. An
        // earlier version added a `Semantics(liveRegion: true)` of its own, which was
        // simply a second copy of what the framework provides.
        content: Text(error.localizedMessage(context)),
        behavior: SnackBarBehavior.floating,
      ),
    );
}
