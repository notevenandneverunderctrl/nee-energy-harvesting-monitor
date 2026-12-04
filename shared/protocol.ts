import {z} from 'zod';
const num=z.number().finite(); const nullable=num.nullable();
export const configurationSchema=z.object({
  board:z.string(), motion_sensor:z.string(), capacitor_capacitance_f:num.positive().nullable(),
  capacitor_voltage_rating:num.positive().nullable(), measurement_point:z.enum(['after_rectifier','conditioned_generator','unconfirmed']),
  acceptance_metric:z.enum(['stored','delivered','generator']), requirement_confirmed:z.boolean(), scaling_confirmed:z.boolean(),
  energy_per_25mm_mj:num.positive(), min_stroke_mm:num.positive(), max_stroke_mm:num.positive(),
  sample_interval_ms:num.positive(), max_sample_gap_ms:num.positive(), bandwidth_verified:z.boolean(),
  boundary_compatible:z.boolean(), calibration_verified:z.boolean(), simulation_capacitance_f:num.positive().optional(),
  notes:z.array(z.string()).default([])
});
export type Configuration=z.infer<typeof configurationSchema>;
const base={protocol_version:z.literal(1),device_id:z.string().min(1).max(80),boot_id:z.string().min(1).max(80),t_ms:num.nonnegative(),measurement_mode:z.enum(['simulation','real'])};
export const strokeSchema=z.object({...base,type:z.literal('stroke'),stroke_id:num.int().positive(),direction:z.enum(['extension','retraction','unknown']),
  displacement_mm:nullable,displacement_source:z.enum(['measured','fixed_endpoint','assumed','simulated','unknown']),
  duration_s:num.nonnegative(),window_duration_s:num.nonnegative(),delivered_energy_mj:nullable,generator_energy_mj:nullable,
  stored_energy_delta_mj:nullable,capacitor_voltage_initial:nullable,capacitor_voltage_final:nullable,
  capacitor_energy_initial_mj:nullable,capacitor_energy_final_mj:nullable,peak_power_mw:nullable,average_power_mw:nullable,
  efficiency_pct:nullable,efficiency_reason:z.string(),required_energy_mj:nullable,achievement_pct:nullable,
  result:z.enum(['PASS','FAIL','INCONCLUSIVE']),evaluation_provisional:z.boolean(),valid:z.boolean(),errors:z.array(z.string()),sample_count:num.int().nonnegative(),max_sample_gap_ms:num.nonnegative()
});
export type Stroke=z.infer<typeof strokeSchema> & {received_at?:string};
export const liveSchema=z.object({...base,type:z.literal('live'),state:z.enum(['IDLE','STROKE_STARTED','STROKE_IN_PROGRESS','SETTLING','STROKE_COMPLETED','ERROR']),position_mm:nullable,position_source:z.enum(['measured','simulated','endpoint','unknown']),endpoint:z.enum(['extended','retracted','unknown']),direction:z.enum(['extension','retraction','unknown']),cycle_status:z.enum(['waiting','measuring','paused','voltage_error']).optional(),cycle_count:num.int().nonnegative().optional(),cycle_energy_mj:nullable.optional(),cycle_duration_s:nullable.optional(),capacitor_voltage:nullable,capacitor_energy_mj:nullable,voltage_v:nullable,current_a:nullable,power_mw:nullable,stroke_id:num.int().nonnegative(),displacement_mm:nullable,duration_s:nullable,delivered_energy_mj:nullable,stored_energy_delta_mj:nullable});
export type Live=z.infer<typeof liveSchema>;
export const messageSchema=z.discriminatedUnion('type',[
 z.object({...base,type:z.literal('connected'),firmware:z.string()}),
 z.object({...base,type:z.literal('config'),config:configurationSchema}),
 z.object({...base,type:z.literal('calibration'),message:z.string(),verified:z.boolean()}),
 z.object({...base,type:z.literal('warning'),code:z.string(),message:z.string()}),
 z.object({...base,type:z.literal('sensor_error'),code:z.string(),message:z.string()}),
 z.object({...base,type:z.literal('stroke_started'),stroke_id:num.int().positive(),direction:z.enum(['extension','retraction','unknown'])}),
 z.object({...base,type:z.literal('heartbeat')}),liveSchema,strokeSchema
]);
export type Message=z.infer<typeof messageSchema>;
export const demoConfig:Configuration={board:'SIMULATED — board to be confirmed',motion_sensor:'Synthetic position driver',capacitor_capacitance_f:.01,simulation_capacitance_f:.01,capacitor_voltage_rating:5.5,measurement_point:'after_rectifier',acceptance_metric:'stored',requirement_confirmed:false,scaling_confirmed:false,energy_per_25mm_mj:35,min_stroke_mm:25,max_stroke_mm:50,sample_interval_ms:5,max_sample_gap_ms:30,bandwidth_verified:true,boundary_compatible:true,calibration_verified:true,notes:['Example 10,000 µF capacitor; not your hardware.','Simulated discharge load returns the capacitor toward 2 V between strokes.','Acceptance boundary and linear scaling are provisional.']};
export const unknownConfig:Configuration={...demoConfig,board:'TO_BE_CONFIRMED',motion_sensor:'TO_BE_CONFIRMED',capacitor_capacitance_f:null,simulation_capacitance_f:undefined,capacitor_voltage_rating:null,measurement_point:'unconfirmed',bandwidth_verified:false,boundary_compatible:false,calibration_verified:false,notes:['Hardware, voltage range, sensor bandwidth and calibration have not been confirmed.']};
export type Connection={transport:'simulator'|'serial'|'none';status:'connected'|'disconnected'|'connecting'|'reconnecting'|'sensor_error';port:string|null;message:string;last_seen:number|null};
export type Snapshot={type:'snapshot';session_id:string;started_at:string;config:Configuration;connection:Connection;mode:'simulation'|'real';live:Live|null;strokes:Stroke[];chart:Live[];warnings:{message:string;at:string}[];auto:boolean};
export type ServerEvent=Snapshot|{type:'measurement';message:Message;received_at:string}|{type:'connection';connection:Connection}|{type:'notice';message:string};
