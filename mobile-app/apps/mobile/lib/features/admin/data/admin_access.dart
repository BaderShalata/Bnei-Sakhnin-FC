import '../../auth/data/auth_repository.dart' show CurrentUser;

/// Which club admin sections an account may open, from the permissions `/auth/me` returns.
///
/// The same permission names the API's guards check (apps/api permissions.ts). Hiding a
/// section is only a convenience: an account without the permission that reached a screen
/// anyway would be refused by the API on every call.
class AdminAccess {
  const AdminAccess(this._permissions);

  factory AdminAccess.of(CurrentUser? user) =>
      AdminAccess(user?.permissions.toSet() ?? const {});

  final Set<String> _permissions;

  bool get news => _permissions.contains('article.read');
  bool get writeNews =>
      _permissions.contains('article.create') ||
      _permissions.contains('article.update');
  bool get publishNews => _permissions.contains('article.publish');
  bool get deleteNews => _permissions.contains('article.delete');

  bool get shop => _permissions.contains('product.manage');

  /// Videos are content, and the API guards them with the article permissions.
  bool get videos => _permissions.contains('article.read');
  bool get deleteVideos => _permissions.contains('article.delete');

  bool get uploadPhotos => _permissions.contains('media.upload');

  /// Sakhnin Junior stories are articles in their own category: the news permissions.
  bool get junior => news;

  /// Speaking on the Fan Page as the club is publishing, so it takes the publish
  /// permission — a community moderator keeps the page, but does not speak for the club.
  bool get fanPage => _permissions.contains('article.publish');

  /// Whether the account sees the way in at all.
  bool get any => news || shop || videos || fanPage;
}
