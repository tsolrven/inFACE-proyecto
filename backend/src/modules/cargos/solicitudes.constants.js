// Solicitudes de cargo (CEE o tutor). Los límites deben coincidir con
// frontend/src/features/cargos/utils/limites.js. Los estados están en
// shared/auth/cargos.js y se reexportan acá: los imports existentes no cambian.
import { ESTADOS_SOLICITUD } from '../../shared/auth/cargos.js';

const MENSAJE_MIN = 10;
const MENSAJE_MAX = 1000;

// «Cargo en el CEE» (presidente, tesorero…): solo en las solicitudes de CEE.
const CARGO_CEE_MIN = 3;
const CARGO_CEE_MAX = 60;

// Motivo de un rechazo (y, más adelante, de una revocación de cargo).
const MOTIVO_MIN = 10;
const MOTIVO_MAX = 500;

// Con un cargo vigente del mismo tipo y carrera, solo se puede solicitar de
// nuevo (renovación) si vence en este número de días o menos.
const DIAS_RENOVACION = 30;

// Días que se conservan los respaldos de una solicitud desde que se resuelve
// (aprobada, rechazada o cancelada). Luego los borra la tarea programada
// (jobs/limpiezaRespaldos.job.js). RF-T-22.
const DIAS_CONSERVACION_RESPALDOS = 30;

export {
  ESTADOS_SOLICITUD,
  MENSAJE_MIN,
  MENSAJE_MAX,
  CARGO_CEE_MIN,
  CARGO_CEE_MAX,
  MOTIVO_MIN,
  MOTIVO_MAX,
  DIAS_RENOVACION,
  DIAS_CONSERVACION_RESPALDOS,
};