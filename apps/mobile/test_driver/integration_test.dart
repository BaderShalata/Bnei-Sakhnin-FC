import 'dart:io';
import 'package:integration_test/integration_test_driver_extended.dart';

/// Driver that writes screenshots taken by integration tests to disk.
///
/// Screenshots are how a design review happens without everyone installing the toolchain,
/// and how an RTL regression is caught by looking rather than by reading an assertion.
Future<void> main() async {
  await integrationDriver(
    onScreenshot: (String name, List<int> bytes, [Map<String, Object?>? args]) async {
      final file = File('screenshots/$name.png');
      await file.parent.create(recursive: true);
      await file.writeAsBytes(bytes);
      return true;
    },
  );
}
