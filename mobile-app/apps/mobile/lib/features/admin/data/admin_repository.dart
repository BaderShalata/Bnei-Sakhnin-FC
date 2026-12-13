import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/api/api_client.dart';
import '../../auth/data/auth_controller.dart';
import 'admin_models.dart';
import 'media_uploader.dart';

/// Everything the club admin screens ask of the API.
///
/// Every call here is refused by the API for an account without the matching permission,
/// whatever the app shows. Hiding a section from a supporter is a convenience; the API's
/// check is the control.
class AdminRepository {
  AdminRepository(this._api, this._uploader);

  final ApiClient _api;
  final MediaUploader _uploader;

  // -- Photos -----------------------------------------------------------------------------

  Future<AdminImage> uploadImage(
    Uint8List bytes, {
    required String altText,
    required String altLocale,
  }) => _uploader.upload(bytes, altText: altText, altLocale: altLocale);

  // -- News -------------------------------------------------------------------------------

  Future<List<AdminArticleRow>> articles() async {
    final data = await _api.get<Map<String, dynamic>>(
      '/admin/content/articles?limit=100',
    );
    return (data['items'] as List<dynamic>)
        .map((r) => AdminArticleRow.fromJson(r as Map<String, dynamic>))
        .toList();
  }

  Future<AdminArticle> article(String id) async => AdminArticle.fromJson(
    await _api.get<Map<String, dynamic>>('/admin/content/articles/$id'),
  );

  Future<List<AdminCategory>> articleCategories() async {
    final data = await _api.get<List<dynamic>>('/admin/content/categories');
    return data
        .map((c) => AdminCategory.fromJson(c as Map<String, dynamic>))
        .toList();
  }

  /// Gone from the app straight away: the API keeps the record, marked deleted, so the
  /// history behind it stays intact.
  Future<void> deleteArticle(String id) =>
      _api.delete<dynamic>('/admin/content/articles/$id');

  /// Always a draft: publishing is its own step, and its own permission.
  Future<AdminArticle> createArticle(ArticleDraft draft) async =>
      AdminArticle.fromJson(
        await _api.post<Map<String, dynamic>>(
          '/admin/content/articles',
          body: draft.toJson(),
        ),
      );

  Future<AdminArticle> updateArticle(
    String id,
    int version,
    ArticleDraft draft,
  ) async => AdminArticle.fromJson(
    await _api.put<Map<String, dynamic>>(
      '/admin/content/articles/$id',
      body: {...draft.toJson(), 'version': version},
    ),
  );

  Future<AdminArticle> setArticleStatus(
    String id,
    ArticleStatus status,
  ) async => AdminArticle.fromJson(
    await _api.patch<Map<String, dynamic>>(
      '/admin/content/articles/$id/status',
      body: {'status': status},
    ),
  );

  // -- Shop -------------------------------------------------------------------------------

  Future<List<AdminProduct>> products() async {
    final data = await _api.get<List<dynamic>>('/admin/shop/products');
    return data
        .map((p) => AdminProduct.fromJson(p as Map<String, dynamic>))
        .toList();
  }

  /// There is no admin endpoint for one product, so it is found in the list.
  Future<AdminProduct?> product(String id) async {
    for (final p in await products()) {
      if (p.id == id) return p;
    }
    return null;
  }

  Future<List<ShopCategory>> shopCategories(String locale) async {
    final data = await _api.get<List<dynamic>>(
      '/shop/categories?locale=$locale',
      authenticated: false,
    );
    return data
        .map((c) => ShopCategory.fromJson(c as Map<String, dynamic>))
        .toList();
  }

  /// Returns the new product's id. It starts as a draft, invisible in the shop.
  Future<String> createProduct(String slug, ProductDraft draft) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/admin/shop/products',
      body: {'slug': slug, ...draft.toJson()},
    );
    return data['id'] as String;
  }

  Future<void> updateProduct(String id, ProductDraft draft) =>
      _api.put<dynamic>('/admin/shop/products/$id', body: draft.toJson());

  Future<void> setProductStatus(String id, ProductStatus status) =>
      _api.patch<dynamic>(
        '/admin/shop/products/$id/status',
        body: {'status': status},
      );

  Future<void> addVariant(
    String productId, {
    required String sku,
    required int priceMinor,
    required int openingStock,
    String? size,
  }) => _api.post<dynamic>(
    '/admin/shop/products/$productId/variants',
    body: {
      'sku': sku,
      if (size != null && size.isNotEmpty) 'size': size,
      'priceMinor': priceMinor,
      'openingStock': openingStock,
    },
  );

  Future<void> updateVariant(
    String variantId, {
    int? priceMinor,
    String? size,
    bool? isActive,
  }) => _api.patch<dynamic>(
    '/admin/shop/variants/$variantId',
    body: {'priceMinor': ?priceMinor, 'size': ?size, 'isActive': ?isActive},
  );

  /// A change and a reason, never a new total: stock moves through the ledger.
  Future<void> moveStock(
    String variantId, {
    required int delta,
    required String reason,
    String? note,
  }) => _api.post<dynamic>(
    '/admin/shop/variants/$variantId/stock',
    body: {
      'delta': delta,
      'reason': reason,
      if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
    },
  );

  // -- Videos -----------------------------------------------------------------------------

  Future<List<AdminVideoRow>> videos() async {
    final data = await _api.get<Map<String, dynamic>>(
      '/admin/videos?limit=100',
    );
    return (data['items'] as List<dynamic>)
        .map((r) => AdminVideoRow.fromJson(r as Map<String, dynamic>))
        .toList();
  }

  Future<AdminVideo> video(String id) async => AdminVideo.fromJson(
    await _api.get<Map<String, dynamic>>('/admin/videos/$id'),
  );

  /// Returns the new video's id. It starts as a draft.
  Future<String> createVideo(VideoDraft draft) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/admin/videos',
      body: draft.toJson(),
    );
    return data['id'] as String;
  }

  Future<void> updateVideo(String id, VideoDraft draft) =>
      _api.put<dynamic>('/admin/videos/$id', body: draft.toJson());

  Future<void> setVideoStatus(String id, VideoStatus status) =>
      _api.patch<dynamic>('/admin/videos/$id/status', body: {'status': status});

  /// Off the shop and out of the admin list. Past orders keep their details: the API
  /// keeps the product, marked deleted and archived, rather than erasing it.
  Future<void> deleteProduct(String id) =>
      _api.delete<dynamic>('/admin/shop/products/$id');

  Future<void> deleteVideo(String id) =>
      _api.delete<dynamic>('/admin/videos/$id');

  // -- Fan Page ---------------------------------------------------------------------------

  /// The club's own posts, pinned first. Works while the Fan Page is still closed to
  /// supporters, so the club can have it ready on the day it opens.
  Future<AdminFanPosts> fanPosts() async => AdminFanPosts.fromJson(
    await _api.get<Map<String, dynamic>>('/admin/community/posts?limit=100'),
  );

  Future<AdminFanPost> fanPost(String id) async => AdminFanPost.fromJson(
    await _api.get<Map<String, dynamic>>('/admin/community/posts/$id'),
  );

  /// Posted straight away, with the Club badge — there is no draft step.
  Future<AdminFanPost> createFanPost(FanPostDraft draft) async =>
      AdminFanPost.fromJson(
        await _api.post<Map<String, dynamic>>(
          '/admin/community/posts',
          body: draft.toJson(),
        ),
      );

  Future<AdminFanPost> updateFanPost(String id, FanPostDraft draft) async =>
      AdminFanPost.fromJson(
        await _api.put<Map<String, dynamic>>(
          '/admin/community/posts/$id',
          body: draft.toJson(),
        ),
      );

  Future<void> deleteFanPost(String id) =>
      _api.delete<dynamic>('/admin/community/posts/$id');
}

final adminRepositoryProvider = Provider<AdminRepository>((ref) {
  final api = ref.watch(apiClientProvider);
  return AdminRepository(api, MediaUploader(api));
});
