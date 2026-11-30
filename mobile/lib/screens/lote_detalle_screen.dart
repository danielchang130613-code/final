import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../core/pocketbase_client.dart';
import '../core/theme.dart';
import '../models/models.dart';

// Detalle del lote + historial de eventos (creados por el servidor).
class LoteDetalleScreen extends StatefulWidget {
  final String loteId;
  const LoteDetalleScreen({super.key, required this.loteId});
  @override
  State<LoteDetalleScreen> createState() => _LoteDetalleScreenState();
}

class _LoteDetalleScreenState extends State<LoteDetalleScreen> {
  Lote? _lote;
  List<dynamic> _eventos = [];

  @override
  void initState() { super.initState(); _cargar(); }

  Future<void> _cargar() async {
    try {
      final lote = await Pb.pb.collection('lotes').getOne(widget.loteId);
      final ev = await Pb.pb.collection('eventos').getList(filter: 'lote_id = "${widget.loteId}"', sort: 'fecha');
      setState(() { _lote = Lote.fromMap(lote.toJson()); _eventos = ev.items; });
    } catch (_) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Sin conexión')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = _lote;
    return Scaffold(
      appBar: AppBar(title: Text(l?.codigo ?? 'Detalle'), backgroundColor: AppColors.tinta, foregroundColor: Colors.white,
        leading: IconButton(icon: const Icon(Icons.arrow_back), onPressed: () => context.go('/lotes'))),
      body: l == null
          ? const Center(child: CircularProgressIndicator())
          : ListView(padding: const EdgeInsets.all(16), children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(color: Colors.white, borderRadius: AppTheme.borde, boxShadow: AppTheme.sombra),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Estado: ${l.estado}', style: const TextStyle(fontWeight: FontWeight.bold)),
                  Text('Cantidad estimada: ${l.cantidadEstimada} kg'),
                  Text('Peso neto: ${l.pesoNeto} kg'),
                  if (l.calidad != null) Text('Calidad: ${l.calidad} · Precio congelado: S/ ${l.precioCongelado}/kg'),
                  if (l.estado == 'aceptado') Text('Valor del lote: S/ ${l.valor.toStringAsFixed(2)}', style: const TextStyle(color: AppColors.verde, fontWeight: FontWeight.bold)),
                  if (l.motivoRechazo != null && l.motivoRechazo!.isNotEmpty) Text('Motivo de rechazo: ${l.motivoRechazo}'),
                ]),
              ),
              const SizedBox(height: 16),
              const Text('Historial', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
              ..._eventos.map((e) => ListTile(
                    dense: true,
                    title: Text('${e.data['estado_anterior'] ?? '—'} → ${e.data['estado_nuevo']}'),
                    subtitle: Text('${e.data['fecha'] ?? ''}'),
                  )),
            ]),
    );
  }
}
