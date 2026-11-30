import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../core/pocketbase_client.dart';
import '../core/theme.dart';
import '../models/models.dart';

// Lista de lotes: tarjetas blancas redondeadas con badge de color por estado
// (Amarillo = En Proceso, Verde = Aceptado, Rojo = Rechazado).
class LotesScreen extends StatefulWidget {
  const LotesScreen({super.key});
  @override
  State<LotesScreen> createState() => _LotesScreenState();
}

class _LotesScreenState extends State<LotesScreen> {
  List<Lote> _lotes = [];
  bool _offline = false;

  @override
  void initState() { super.initState(); _cargar(); _suscribir(); }

  Future<void> _cargar() async {
    final sesion = await Pb.sesionGuardada();
    if (sesion == null) { if (mounted) context.go('/login'); return; }
    try {
      final res = await Pb.pb.collection('lotes').getList(filter: 'productor_id = "${sesion['id']}"', sort: '-created');
      setState(() { _lotes = res.items.map((e) => Lote.fromMap(e.toJson())).toList(); _offline = false; });
    } catch (_) {
      final (cache, _) = await Pb.lotesCacheados();
      setState(() { _lotes = cache.map(Lote.fromMap).toList(); _offline = true; });
    }
  }

  void _suscribir() {
    // Tiempo real: pb.collection('lotes').subscribe('*', callback)
    Pb.pb.collection('lotes').subscribe('*', (_) => _cargar());
  }

  static Color colorEstado(String estado) => switch (estado) {
        'aceptado' => AppColors.verde,
        'rechazado' => AppColors.rojo,
        'recibido' || 'en_control' => AppColors.amarillo,
        'anunciado' => Colors.blue,
        _ => Colors.grey,
      };

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Mis lotes'), backgroundColor: AppColors.tinta, foregroundColor: Colors.white,
        leading: IconButton(icon: const Icon(Icons.arrow_back), onPressed: () => context.go('/dashboard'))),
      floatingActionButton: FloatingActionButton(
        backgroundColor: AppColors.acento, foregroundColor: Colors.white,
        onPressed: () => context.go('/anuncio'), child: const Icon(Icons.add)),
      body: _offline
          ? const Center(child: Text('Sin conexión — mostrando datos guardados'))
          : RefreshIndicator(
              onRefresh: _cargar,
              child: ListView.builder(
                padding: const EdgeInsets.all(16),
                itemCount: _lotes.length,
                itemBuilder: (_, i) {
                  final l = _lotes[i];
                  final color = colorEstado(l.estado);
                  return Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(color: Colors.white, borderRadius: AppTheme.borde, boxShadow: AppTheme.sombra),
                    child: InkWell(
                      onTap: () => context.push('/lote/${l.id}'),
                      child: Row(children: [
                        Container(width: 6, height: 48, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(99))),
                        const SizedBox(width: 12),
                        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(l.codigo, style: const TextStyle(fontWeight: FontWeight.bold, color: AppColors.tinta)),
                          Text('Estimado ${l.cantidadEstimada} kg · Neto ${l.pesoNeto > 0 ? '${l.pesoNeto} kg' : '—'}'),
                          if (l.estado == 'aceptado') Text('Valor S/ ${l.valor.toStringAsFixed(2)} (Cal. ${l.calidad})', style: const TextStyle(color: AppColors.verde)),
                        ])),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                          decoration: BoxDecoration(color: color.withOpacity(0.15), borderRadius: BorderRadius.circular(999)),
                          child: Text(l.estado.replaceAll('_', ' '), style: TextStyle(color: color, fontWeight: FontWeight.bold, fontSize: 12)),
                        ),
                      ]),
                    ),
                  );
                },
              ),
            ),
    );
  }
}
