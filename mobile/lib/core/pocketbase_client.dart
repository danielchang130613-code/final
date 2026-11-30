import 'dart:convert';
import 'package:pocketbase/pocketbase.dart';
import 'package:shared_preferences/shared_preferences.dart';

// Cliente PocketBase + caché offline (shared_preferences).
// REGLA: sin autenticación; el "login" es guardar el código de productor.
class Pb {
  static const baseUrl = 'http://10.0.2.2:8090'; // 10.0.2.2 = localhost en el emulador Android
  static final pb = PocketBase(baseUrl);

  static const _kCodigo = 'codigo_productor';
  static const _kProductor = 'productor_json';
  static const _kLotes = 'lotes_json';
  static const _kSaldo = 'saldo';

  static Future<void> guardarSesion(Map<String, dynamic> productor) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kCodigo, productor['codigo'] as String);
    await prefs.setString(_kProductor, jsonEncode(productor));
  }

  static Future<Map<String, dynamic>?> sesionGuardada() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_kProductor);
    return raw == null ? null : jsonDecode(raw) as Map<String, dynamic>;
  }

  static Future<void> cerrarSesion() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kCodigo);
    await prefs.remove(_kProductor);
  }

  // Offline first: guarda la última lista de lotes y el saldo.
  static Future<void> cachearLotes(List<Map<String, dynamic>> lotes, double saldo) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kLotes, jsonEncode(lotes));
    await prefs.setDouble(_kSaldo, saldo);
  }

  static Future<(List<Map<String, dynamic>>, double)> lotesCacheados() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_kLotes);
    final lista = raw == null ? <Map<String, dynamic>>[] : (jsonDecode(raw) as List).cast<Map<String, dynamic>>();
    return (lista, prefs.getDouble(_kSaldo) ?? 0);
  }
}
