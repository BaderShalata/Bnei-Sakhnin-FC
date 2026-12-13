import 'api_base_url.dart';

/// A picture the API names — a team's crest — as an address this build can load.
///
/// The API serves its own copies of crests at paths relative to itself
/// (`/api/v1/football/teams/…/crest?v=…`), because the same answer reaches the Android
/// emulator at 10.0.2.2, a phone on the developer's network at a LAN address, and
/// supporters at the production host. Each build resolves the path against the address it
/// was built for. An absolute address is used as it is.
///
/// The football data provider's servers are never loaded from, whatever an answer says:
/// the club's backend fetches the provider's pictures once and serves them itself, so the
/// provider is not contacted by every phone that opens the app.
String? resolveApiMediaUrl(String? url, {String base = apiBaseUrl}) {
  if (url == null) return null;
  final trimmed = url.trim();
  if (trimmed.isEmpty) return null;
  final uri = Uri.tryParse(trimmed);
  if (uri == null) return null;
  if (_isProviderHost(uri.host)) return null;
  if (uri.hasScheme) {
    return uri.scheme == 'https' || uri.scheme == 'http' ? trimmed : null;
  }
  // A relative address only makes sense from the API's own root.
  if (!trimmed.startsWith('/')) return null;
  return Uri.parse(base).resolveUri(uri).toString();
}

bool _isProviderHost(String host) {
  final h = host.toLowerCase();
  return h == 'api-sports.io' ||
      h.endsWith('.api-sports.io') ||
      h == 'api-football.com' ||
      h.endsWith('.api-football.com');
}
