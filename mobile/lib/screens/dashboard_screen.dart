import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../core/pocketbase_client.dart';
import '../core/theme.dart';
import '../models/models.dart';

// Dashboard: tarjeta superior oscura con el productor + cuadrícula de
// tarjetas blancas (Lotes Anunciados, En Proceso, Aceptados, Saldo).
// Offline first: si no hay conexión muestra la caché + banner "Sin conexión".
class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});
  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  Productor? _productor;
  List<Lote> _lotes = [];
  bool _offline = false;

  @override
  void initState() {
    super.initState();
    _cargar();
    _suscribir();
  }

  Future<void> _cargar() async {
    final sesion = await Pb.sesionGuardada();
    if (sesion == null) { if (mounted) context.go('/login'); return; }
    setState(() => _productor = Productor.fromMap(sesion));
    try {
      final prod = await Pb.pb.collection('productores').getOne(sesion['id']);
      final res = await Pb.pb.collection('lotes').getList(filter: 'productor_id = "${sesion['id']}"', sort: '-created');
      final lotes = res.items.map((e) => Lote.fromMap(e.toJson())).toList();
      await Pb.cachearLotes(res.items.map((e) => e.toJson()).toList(), (prod.data['saldo'] ?? 0).toDouble());
      setState(() { _productor = Productor.fromMap(prod.toJson()); _lotes = lotes; _offline = false; });
    } catch (_) {
      final (cache, saldo) = await Pb.lotesCacheados();
      setState(() { _lotes = cache.map(Lote.fromMap).toList(); _offline = true; });
    }
  }

  void _suscribir() {
    // Tiempo real: pb.collection('lotes').subscribe('*', callback)
    Pb.pb.collection('lotes').subscribe('*', (_) => _cargar());
  }

  @override
  Widget build(BuildContext context) {
    final anunciados = _lotes.where((l) => l.estado == 'anunciado').length;
    final enProceso = _lotes.where((l) => ['recibido', 'en_control'].contains(l.estado)).length;
    final aceptados = _lotes.where((l) => l.estado == 'aceptado').length;
    return Scaffold(
      appBar: AppBar(
        title: const Text('AgroAcopio'),
        backgroundColor: AppColors.tinta, foregroundColor: Colors.white,
        actions: [
          IconButton(icon: const Icon(Icons.logout), onPressed: () async { await Pb.cerrarSesion(); if (mounted) context.go('/login'); }),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _cargar,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          if (_offline)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: Colors.amber.shade100, borderRadius: BorderRadius.circular(16)),
              child: const Row(children: [Icon(Icons.wifi_off, color: Colors.amber), SizedBox(width: 8), Text('Sin conexión — mostrando datos guardados')]),
            ),
          // Tarjeta superior oscura con el productor
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(color: AppColors.tinta, borderRadius: AppTheme.borde, boxShadow: AppTheme.sombra),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(_productor?.nombre ?? 'Productor', style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.bold)),
              Text('Código ${_productor?.codigo ?? ''} · ${_productor?.telefono ?? ''}', style: const TextStyle(color: Colors.white70)),
              const SizedBox(height: 12),
              const Text('Saldo pendiente', style: TextStyle(color: Colors.white70, fontSize: 12)),
              Text('S/ ${(_productor?.saldo ?? 0).toStringAsFixed(2)}', style: const TextStyle(color: Colors.white, fontSize: 28, fontWeight: FontWeight.bold)),
            ]),
          ),
          const SizedBox(height: 16),
          GridView.count(
            crossAxisCount: 2, shrinkWrap: true, physics: const NeverScrollableScrollPhysics(),
            crossAxisSpacing: 12, mainAxisSpacing: 12, childAspectRatio: 1.4,
            children: [
              _tarjeta(Icons.campaign, 'Lotes Anunciados', '$anunciados', AppColors.amarillo, () => context.go('/lotes')),
              _tarjeta(Icons.hourglass_top, 'En Proceso', '$enProceso', Colors.blue, () => context.go('/lotes')),
              _tarjeta(Icons.check_circle, 'Aceptados', '$aceptados', AppColors.verde, () => context.go('/lotes')),
              _tarjeta(Icons.payments, 'Saldo', 'S/ ${(_productor?.saldo ?? 0).toStringAsFixed(0)}', AppColors.vino, () => context.go('/lotes')),
            ],
          ),
          const SizedBox(height: 16),
          ElevatedButton.icon(
            onPressed: () => context.go('/anuncio'),
            icon: const Icon(Icons.add), label: const Text('Anunciar lote'),
          ),
        ]),
      ),
    );
  }

  Widget _tarjeta(IconData icono, String titulo, String valor, Color color, VoidCallback onTap) {
    return InkWell(
      onTap: onTap, borderRadius: AppTheme.borde,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: Colors.white, borderRadius: AppTheme.borde, boxShadow: AppTheme.sombra),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [
          Icon(icono, color: color, size: 28),
          const SizedBox(height: 8),
          Text(valor, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: AppColors.tinta)),
          Text(titulo, style: const TextStyle(color: Colors.grey, fontSize: 13)),
        ]),
      ),
    );
  }
}
