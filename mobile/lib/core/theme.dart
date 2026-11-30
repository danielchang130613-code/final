import 'package:flutter/material.dart';

// Paleta AgroAcopio (referencia visual: dashboard oscuro + acento mostaza/rosa).
class AppColors {
  static const tinta = Color(0xFF1E293B); // sidebar / tarjeta oscura
  static const vino = Color(0xFF8E1C48);
  static const acento = Color(0xFFD97706); // mostaza (botones)
  static const rosa = Color(0xFFF8BBD0);
  static const fondo = Color(0xFFF3F4F6);
  static const amarillo = Color(0xFFF59E0B);
  static const verde = Color(0xFF10B981);
  static const rojo = Color(0xFFEF4444);
}

class AppTheme {
  // REGLA UI: BorderRadius.circular(24) + sombras suaves, sin bordes duros.
  static const radio = 24.0;
  static BorderRadius get borde => BorderRadius.circular(radio);

  static List<BoxShadow> get sombra => [
        BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 20, offset: const Offset(0, 4)),
      ];

  static ThemeData get light => ThemeData(
        useMaterial3: true,
        fontFamily: 'Poppins',
        scaffoldBackgroundColor: AppColors.fondo,
        colorScheme: ColorScheme.fromSeed(seedColor: AppColors.acento),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: Colors.white,
          border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
          contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        ),
        elevatedButtonTheme: ElevatedButtonThemeData(
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.acento,
            foregroundColor: Colors.white,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
          ),
        ),
      );
}
