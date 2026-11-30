import 'dart:io';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:http/http.dart' as http;
import '../core/pocketbase_client.dart';
import '../core/theme.dart';

// Formulario de anuncio: TextFormField + FocusNode + selector de hasta 3
// imágenes con image_picker. REGLA: el lote nace en `anunciado` (servidor).
class AnuncioScreen extends StatefulWidget {
  const AnuncioScreen({super.key});
  @override
  State<AnuncioScreen> createState() => _AnuncioScreenState();
}

class _AnuncioScreenState extends State<AnuncioScreen> {
  final _form = GlobalKey<FormState>();
  final _focusCantidad = FocusNode();
  final _cantidad = TextEditingController();
  final _picker = ImagePicker();
  List<XFile> _fotos = [];
  List<dynamic> _productos = [];
  String? _productoId;
  bool _enviando = false;

  @override
  void initState() {
    super.initState();
    Pb.pb.collection('productos').getFullList().then((r) => setState(() => _productos = r)).catchError((_) {});
  }

  Future<void> _elegirFotos() async {
    // REGLA: máximo 3 fotos por lote.
    final res = await _picker.pickMultiImage(imageQuality: 80);
    setState(() => _fotos = res.take(3).toList());
  }

  Future<void> _enviar() async {
    if (!_form.currentState!.validate()) return;
    final sesion = await Pb.sesionGuardada();
    if (sesion == null || _productoId == null) return;
    setState(() => _enviando = true);
    try {
      // Fotos opcionales (hasta 3) — si existen se envían como multipart.
      final files = <http.MultipartFile>[];
      for (final f in _fotos) {
        files.add(await http.MultipartFile.fromPath('fotos', f.path, filename: f.name));
      }
      await Pb.pb.collection('lotes').create(
        body: {
          'productor_id': sesion['id'],
          'producto_id': _productoId!,
          'cantidad_estimada': double.parse(_cantidad.text),
        },
        files: files,
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Lote anunciado correctamente')));
        context.go('/lotes');
      }
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
    } finally {
      if (mounted) setState(() => _enviando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Anunciar lote'), backgroundColor: AppColors.tinta, foregroundColor: Colors.white,
        leading: IconButton(icon: const Icon(Icons.arrow_back), onPressed: () => context.go('/dashboard'))),
      body: Form(
        key: _form,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          DropdownButtonFormField<String>(
            value: _productoId,
            decoration: const InputDecoration(labelText: 'Producto'),
            items: _productos.map((p) => DropdownMenuItem(value: p.id as String, child: Text('${p.data['nombre']} — S/ ${p.data['precio_kilo']}/kg'))).toList(),
            onChanged: (v) => setState(() => _productoId = v),
            validator: (v) => v == null ? 'Seleccione un producto' : null,
          ),
          const SizedBox(height: 16),
          TextFormField(
            controller: _cantidad, focusNode: _focusCantidad, keyboardType: const TextInputType.numberWithOptions(decimal: true),
            decoration: const InputDecoration(labelText: 'Cantidad estimada (kg)'),
            validator: (v) => (double.tryParse(v ?? '') ?? 0) <= 0 ? 'Debe ser mayor a 0' : null,
            onFieldSubmitted: (_) => _focusCantidad.unfocus(),
          ),
          const SizedBox(height: 16),
          OutlinedButton.icon(onPressed: _elegirFotos, icon: const Icon(Icons.photo_library), label: Text('Fotos (${_fotos.length}/3)')),
          const SizedBox(height: 8),
          Wrap(spacing: 8, children: _fotos.map((f) => ClipRRect(borderRadius: BorderRadius.circular(12), child: Image.file(File(f.path), width: 80, height: 80, fit: BoxFit.cover))).toList()),
          const SizedBox(height: 24),
          ElevatedButton(onPressed: _enviando ? null : _enviar, child: _enviando ? const CircularProgressIndicator(color: Colors.white) : const Text('Anunciar lote')),
        ]),
      ),
    );
  }
}
