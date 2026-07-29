import '../../../core/media/remote_image.dart';

class Player {
  const Player({
    required this.id,
    required this.slug,
    required this.position,
    required this.fullName,
    required this.shortName,
    required this.appearances,
    required this.goals,
    required this.assists,
    required this.isFallbackLocale,
    this.squadNumber,
    this.photo,
    this.nationality,
    this.dateOfBirth,
    this.heightCm,
    this.biography,
  });

  final String id;
  final String slug;
  final int? squadNumber;
  final String position;
  final String fullName;
  final String shortName;
  final RemoteImage? photo;
  final String? nationality;
  final DateTime? dateOfBirth;
  final int? heightCm;
  final int appearances;
  final int goals;
  final int assists;
  final String? biography;
  final bool isFallbackLocale;

  /// Derived rather than stored: an age column would be wrong the day after it was
  /// written, and nobody would notice.
  int? get age {
    final dob = dateOfBirth;
    if (dob == null) return null;
    final now = DateTime.now();
    var years = now.year - dob.year;
    if (now.month < dob.month ||
        (now.month == dob.month && now.day < dob.day)) {
      years -= 1;
    }
    return years;
  }

  static Player fromJson(Map<String, dynamic> j) => Player(
    id: j['id'] as String,
    slug: j['slug'] as String,
    squadNumber: j['squadNumber'] as int?,
    position: j['position'] as String,
    fullName: j['fullName'] as String,
    shortName: j['shortName'] as String,
    photo: RemoteImage.fromJson(j['photo'] as Map<String, dynamic>?),
    nationality: j['nationality'] as String?,
    dateOfBirth: j['dateOfBirth'] != null
        ? DateTime.parse(j['dateOfBirth'] as String)
        : null,
    heightCm: j['heightCm'] as int?,
    appearances: j['appearances'] as int? ?? 0,
    goals: j['goals'] as int? ?? 0,
    assists: j['assists'] as int? ?? 0,
    biography: j['biography'] as String?,
    isFallbackLocale: j['isFallbackLocale'] as bool? ?? false,
  );
}

class PositionGroup {
  const PositionGroup({required this.position, required this.players});

  final String position;
  final List<Player> players;
}

/// A member of the coaching staff.
///
/// Deliberately not a [Player]: staff have no shirt number, no season statistics and no
/// detail page, and modelling them as a player with those fields empty would invite a
/// screen to render a blank stat line for the head coach.
class StaffMember {
  const StaffMember({
    required this.id,
    required this.slug,
    required this.role,
    required this.fullName,
    required this.roleName,
    this.photo,
  });

  final String id;
  final String slug;

  /// The enum the club groups by — not what a supporter reads.
  final String role;
  final String fullName;

  /// The translated job title, which is what actually appears on screen.
  final String roleName;
  final RemoteImage? photo;

  factory StaffMember.fromJson(Map<String, dynamic> json) => StaffMember(
    id: json['id'] as String,
    slug: json['slug'] as String,
    role: json['role'] as String,
    fullName: json['fullName'] as String,
    roleName: json['roleName'] as String,
    photo: RemoteImage.fromJson(json['photo'] as Map<String, dynamic>?),
  );
}
