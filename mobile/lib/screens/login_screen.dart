import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../core/pocketbase_client.dart';
import '../core/theme.dart';

// Login: fondo blanco con círculo decorativo (esquina superior izquierda,
// como la referencia) + título "AgroAcopio" + botón "Ingresar Código".
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _codigo = TextEditingController();
  final _focus = FocusNode();
  bool _cargando = false;
  String? _error;

  Future<void> _ingresar() async {
    setState(() { _cargando = true; _error = null; });
    try {
      // REGLA: sin autenticación real — el código identifica al productor.
      final res = await Pb.pb.collection('productores').getList(filter: 'codigo = "${_codigo.text.trim()}"');
      if (res.items.isEmpty) throw Exception('Código no encontrado. Verifique e intente de nuevo.');
      await Pb.guardarSesion(res.items.first.toJson());
      if (mounted) context.go('/dashboard');
    } catch (e) {
      setState(() => _error = 'Sin conexión o código inválido. Intente de nuevo.');
    } finally {
      if (mounted) setState(() => _cargando = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Stack(
        children: [
          // Círculo decorativo superior izquierdo
          Positioned(
            top: -120, left: -120,
            child: Container(width: 280, height: 280, decoration: const BoxDecoration(shape: BoxShape.circle, color: AppColors.rosa)),
          ),
          Positioned(
            top: -60, left: -60,
            child: Container(width: 180, height: 180, decoration: const BoxDecoration(shape: BoxShape.circle, color: AppColors.acento)),
          ),
          SafeArea(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.all(28),
                child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  const Icon(Icons.agriculture, size: 64, color: AppColors.acento),
                  const SizedBox(height: 12),
                  const Text('AgroAcopio', textAlign: TextAlign.center, style: TextStyle(fontSize: 32, fontWeight: FontWeight.bold, color: AppColors.tinta)),
                  const SizedBox(height: 8),
                  const Text('Ingrese su código de productor para continuar', textAlign: TextAlign.center, style: TextStyle(color: Colors.grey)),
                  const SizedBox(height: 28),
                  TextField(
                    controller: _codigo, focusNode: _focus, textCapitalization: TextCapitalization.characters,
                    decoration: const InputDecoration(labelText: 'Código de productor', hintText: 'Ej. P-AB12CD'),
                    onSubmitted: (_) => _ingresar(),
                  ),
                  if (_error != null) ...[
                    const SizedBox(height: 12),
                    Text(_error!, style: const TextStyle(color: AppColors.rojo)),
                  ],
                  const SizedBox(height: 20),
                  ElevatedButton(
                    onPressed: _cargando ? null : _ingresar,
                    child: _cargando ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2)) : const Text('Ingresar Código'),
                  ),
                ]),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
