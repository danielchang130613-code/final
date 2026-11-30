// Modelos espejo de las colecciones PocketBase.
class Productor {
  final String id, codigo, nombre, telefono;
  final double saldo;
  Productor({required this.id, required this.codigo, required this.nombre, required this.telefono, required this.saldo});
  factory Productor.fromMap(Map<String, dynamic> m) => Productor(
        id: m['id'] ?? '',
        codigo: m['codigo'] ?? '',
        nombre: m['nombre'] ?? '',
        telefono: m['telefono'] ?? '',
        saldo: (m['saldo'] ?? 0).toDouble(),
      );
}

class Lote {
  final String id, codigo, estado;
  final String? calidad, motivoRechazo, fechaRecepcion;
  final double cantidadEstimada, pesoNeto, precioCongelado;
  Lote({required this.id, required this.codigo, required this.estado, this.calidad, this.motivoRechazo, this.fechaRecepcion, required this.cantidadEstimada, required this.pesoNeto, required this.precioCongelado});
  factory Lote.fromMap(Map<String, dynamic> m) => Lote(
        id: m['id'] ?? '',
        codigo: m['codigo'] ?? '',
        estado: m['estado'] ?? 'anunciado',
        calidad: m['calidad'],
        motivoRechazo: m['motivo_rechazo'],
        fechaRecepcion: m['fecha_recepcion'],
        cantidadEstimada: (m['cantidad_estimada'] ?? 0).toDouble(),
        pesoNeto: (m['peso_neto'] ?? 0).toDouble(),
        precioCongelado: (m['precio_kilo_congelado'] ?? 0).toDouble(),
      );

  // REGLA: Valor = peso_neto * precio_kilo_congelado * factor (A=1.0, B=0.7, C=0.4)
  double get valor {
    const factor = {'A': 1.0, 'B': 0.7, 'C': 0.4};
    return pesoNeto * precioCongelado * (factor[calidad] ?? 0);
  }
}
