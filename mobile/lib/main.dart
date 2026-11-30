import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'core/pocketbase_client.dart';
import 'core/theme.dart';
import 'screens/login_screen.dart';
import 'screens/dashboard_screen.dart';
import 'screens/lotes_screen.dart';
import 'screens/lote_detalle_screen.dart';
import 'screens/anuncio_screen.dart';

void main() => runApp(const AgroAcopioApp());

final _router = GoRouter(
  initialLocation: '/login',
  routes: [
    GoRoute(path: '/login', builder: (_, __) => const LoginScreen()),
    GoRoute(path: '/dashboard', builder: (_, __) => const DashboardScreen()),
    GoRoute(path: '/lotes', builder: (_, __) => const LotesScreen()),
    GoRoute(path: '/lote/:id', builder: (_, s) => LoteDetalleScreen(loteId: s.pathParameters['id']!)),
    GoRoute(path: '/anuncio', builder: (_, __) => const AnuncioScreen()),
  ],
);

class AgroAcopioApp extends StatelessWidget {
  const AgroAcopioApp({super.key});
  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'AgroAcopio',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light,
      routerConfig: _router,
    );
  }
}
