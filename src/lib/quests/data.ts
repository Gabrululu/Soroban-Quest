import { RELEASE_WORKFLOW } from "./release-workflow";
import type { Quest } from "./types";

export const QUESTS: Quest[] = [
  {
    id: 0,
    slug: "arrival",
    title: "La llegada",
    icon: "🚀",
    region: "lumina",
    description:
      "Crea una identidad en Lumina: una cuenta de Stellar con fondos en la red de pruebas.",
    story:
      "Llegaste a Lumina, una economía digital impulsada por Stellar. Antes de construir, necesitas una identidad.",
    difficulty: "Introducción",
    estimatedTime: "5 min",
    xp: 50,
    prerequisites: [],
    objectives: [
      { id: "wallet", label: "Crea o conecta una billetera Stellar" },
      { id: "address", label: "Obtén tu dirección pública (comienza con G...)" },
      { id: "network", label: "Cambia la billetera a la red de pruebas" },
      { id: "fund", label: "Obtén fondos para la cuenta con Friendbot" },
      { id: "sign", label: "Firma un reto para demostrar que la cuenta es tuya" },
    ],
    concepts: ["Cuentas", "Pares de claves", "Redes", "Friendbot", "Firmas"],
    build: [
      {
        title: "Consigue una billetera",
        body: "Instala Freighter (extensión del navegador) u otra billetera Stellar compatible. Cámbiala a la red de pruebas (Testnet); nunca uses aquí claves de la red principal.",
      },
      {
        title: "O genera un par de claves desde la CLI",
        command: "stellar keys generate builder --network testnet --fund",
      },
      {
        title: "Consulta tu dirección pública",
        command: "stellar keys address builder",
      },
      {
        title: "Obtén fondos con Friendbot",
        body: "Puedes obtener fondos gratis para cualquier cuenta de la red de pruebas.",
        command: "curl 'https://friendbot.stellar.org/?addr=YOUR_G_ADDRESS'",
      },
      {
        title: "Usa la misma cuenta en tu billetera",
        body: "Las siguientes misiones despliegan con --source-account builder, así que la cuenta que firmes aquí debe ser esa. Importa su clave secreta en Freighter (Importar billetera) o firma directamente con la CLI desde el panel VERIFICA.",
        command: "stellar keys secret builder",
      },
      {
        title: "Firma el reto",
        body: "Pulsa CONECTAR BILLETERA Y FIRMAR. La billetera firma un mensaje de un solo uso (SEP-53): no envía ninguna transacción ni cuesta XLM.",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "¿Qué es una cuenta?",
        body: "En Stellar, una cuenta es un registro identificado por una clave pública (G...). Necesita un saldo mínimo de XLM para existir; por eso debe tener fondos.",
      },
      {
        level: "Orientación",
        title: "Dónde buscar",
        body: "Friendbot crea cuentas y les asigna fondos en la red de pruebas. Freighter y Stellar CLI muestran la clave pública que necesitas.",
      },
      {
        level: "Pseudocódigo",
        title: "El proceso",
        body: "generar par de claves -> cambiar a red de pruebas -> usar Friendbot con la clave pública -> la cuenta aparece en el registro",
      },
      {
        level: "Código",
        title: "En un solo comando",
        body: "Esto crea la cuenta y le asigna fondos en un solo comando:",
        code: "stellar keys generate builder --network testnet --fund\nstellar keys address builder",
      },
    ],
    verification: {
      type: "WALLET_CONNECTED",
      inputLabel: "Tu dirección pública de Stellar",
      placeholder: "GXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Firma un reto con tu billetera para demostrar que controlas la cuenta; luego confirmamos en Horizon que existe y tiene fondos. Esta será tu cuenta para el resto de las misiones.",
    },
    rewards: {
      xp: 50,
      achievement: { id: "welcome-builder", name: "Te damos la bienvenida", icon: "🏅" },
      item: { id: "stellar-wallet", name: "Billetera Stellar", icon: "👛" },
    },
    nextQuest: "first-payment",
  },
  {
    id: 1,
    slug: "first-payment",
    title: "El primer pago",
    icon: "💸",
    region: "lumina",
    description: "Envía un pago en la red de pruebas de Stellar y verifícalo en el registro.",
    story:
      "Nova tiene un comercio en Lumina. Un cliente quiere pagarle desde otro país, pero el sistema tradicional tardaría tres días. Tu misión: ayudarla a recibir el pago en Stellar.",
    difficulty: "Fácil",
    estimatedTime: "10 min",
    xp: 100,
    prerequisites: ["arrival"],
    objectives: [
      { id: "build", label: "Crea una transacción de pago en la red de pruebas" },
      { id: "sign", label: "Fírmala con tu clave" },
      { id: "submit", label: "Envíala y guarda el hash de la transacción" },
      { id: "verify", label: "Verifica que el pago figure en el registro" },
    ],
    concepts: ["Cuentas", "Activos", "Transacciones", "Registro", "Operaciones"],
    build: [
      {
        title: "El mostrador de Nova",
        body: "Destino: cualquier cuenta de la red de pruebas (crea otra con la CLI). Activo: XLM. Cantidad: 10. Red: de pruebas.",
      },
      {
        title: "Crea la cuenta de Nova",
        command: "stellar keys generate nova --network testnet --fund",
      },
      {
        title: "Envía el pago",
        command:
          "stellar tx new payment --source-account builder --destination $(stellar keys address nova) --amount 100000000 --network testnet",
      },
      {
        title: "Obtén el hash",
        body: "La CLI muestra el hash al enviar la transacción. También puedes encontrarlo en Stellar Lab o stellar.expert.",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "Transacciones y operaciones",
        body: "Una transacción firmada puede contener hasta 100 operaciones. Un pago es una operación con origen, destino, activo y cantidad. Las cantidades se expresan en stroops (1 XLM = 10 000 000 stroops).",
      },
      {
        level: "Orientación",
        title: "Herramientas",
        body: "Usa `stellar tx new payment` desde la CLI o el creador de transacciones de Stellar Laboratory si prefieres una interfaz visual.",
      },
      {
        level: "Pseudocódigo",
        title: "El proceso",
        body: "cargar cuenta de origen -> agregar operación de pago(destino, activo, cantidad) -> firmar -> enviar a Horizon -> obtener hash",
      },
      {
        level: "Código",
        title: "Con el SDK de JavaScript",
        body: "Si prefieres programar en vez de usar la CLI:",
        code: `const account = await server.loadAccount(source);
const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
  .addOperation(Operation.payment({ destination, asset: Asset.native(), amount: "10" }))
  .setTimeout(30)
  .build();
tx.sign(keypair);
const res = await server.submitTransaction(tx);
console.log(res.hash);`,
      },
    ],
    verification: {
      type: "TRANSACTION_EXISTS",
      inputLabel: "Hash de la transacción",
      placeholder: "Hash hexadecimal de 64 caracteres",
      helper:
        "Buscamos la transacción en Horizon y comprobamos que incluye un pago enviado desde tu cuenta registrada.",
    },
    rewards: {
      xp: 100,
      achievement: { id: "value-in-motion", name: "Valor en movimiento", icon: "🏅" },
      item: { id: "usdc", name: "USDC", icon: "💵" },
    },
    nextQuest: "the-council",
  },
  {
    id: 2,
    slug: "the-council",
    title: "El consejo de Lumina",
    icon: "🗝",
    region: "lumina",
    description: "Crea una cuenta compartida que solo se mueve con varias firmas.",
    story:
      "El tesoro del consejo de Lumina no puede depender de una sola llave. Nova y tú lo custodiarán juntas: ningún pago sale sin las dos firmas.",
    difficulty: "Fácil",
    estimatedTime: "15 min",
    xp: 200,
    prerequisites: ["first-payment"],
    objectives: [
      { id: "account", label: "Crea una cuenta aparte para el tesoro del consejo" },
      { id: "signers", label: "Agrega tu cuenta y la de Nova como firmantes" },
      { id: "thresholds", label: "Exige 2 firmas y retira el poder de la llave maestra" },
      { id: "pay", label: "Envía un pago del tesoro firmado por las dos" },
    ],
    concepts: ["Multifirma", "Firmantes", "Umbrales", "Pesos", "Transacciones"],
    build: [
      {
        title: "Por qué una cuenta aparte",
        body: "No conviertas tu cuenta builder en multifirma: las siguientes misiones despliegan con ella y necesitarías dos firmas para todo. El tesoro es una cuenta nueva.",
        command: "stellar keys generate council --network testnet --fund",
      },
      {
        title: "Agrega a los firmantes",
        body: "Cada firmante tiene un peso. Aquí cada una pesa 1.",
        command:
          "stellar tx new set-options --source-account council --signer $(stellar keys address builder) --signer-weight 1 --network testnet\nstellar tx new set-options --source-account council --signer $(stellar keys address nova) --signer-weight 1 --network testnet",
      },
      {
        title: "Sube los umbrales",
        body: "Con peso maestro 0 la llave original del tesoro ya no firma sola, y con umbral 2 cualquier operación necesita las dos firmas. Hazlo al final: después de este paso, cambiar la cuenta también exige dos firmas.",
        command:
          "stellar tx new set-options --source-account council --master-weight 0 --low-threshold 2 --med-threshold 2 --high-threshold 2 --network testnet",
      },
      {
        title: "Un pago con dos firmas",
        body: "--build-only arma la transacción sin enviarla; cada firmante la firma por turno y al final se envía. La CLI muestra el hash al firmar.",
        command:
          "stellar tx new payment --source-account council --destination $(stellar keys address builder) --amount 10000000 --network testnet --build-only \\\n  | stellar tx sign --sign-with-key builder --network testnet \\\n  | stellar tx sign --sign-with-key nova --network testnet \\\n  | stellar tx send --network testnet",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "Pesos y umbrales",
        body: "Cada operación tiene un nivel (bajo, medio o alto). Una transacción es válida si la suma de los pesos de quienes firmaron alcanza el umbral de ese nivel. Un pago es de nivel medio.",
      },
      {
        level: "Orientación",
        title: "tx_bad_auth",
        body: "Si falta una firma la red responde tx_bad_auth; si sobra una que no hace falta, tx_bad_auth_extra. Firma solo con las cuentas que son firmantes del tesoro.",
      },
      {
        level: "Pseudocódigo",
        title: "El proceso",
        body: "crear tesoro -> set-options: firmante builder (1) -> set-options: firmante nova (1) -> set-options: maestro 0, umbrales 2 -> pago --build-only -> firma builder -> firma nova -> enviar",
      },
      {
        level: "Código",
        title: "Revisa la cuenta",
        body: "Horizon muestra los firmantes y umbrales actuales del tesoro:",
        code: "curl https://horizon-testnet.stellar.org/accounts/$(stellar keys address council)",
      },
    ],
    verification: {
      type: "MULTISIG_TRANSACTION",
      inputLabel: "Hash de la transacción del tesoro",
      placeholder: "Hash hexadecimal de 64 caracteres",
      helper:
        "Comprobamos que la transacción salió de una cuenta aparte con al menos 2 firmantes y umbral medio 2, que tu cuenta es firmante y que la transacción lleva 2 firmas válidas, una tuya.",
      multisig: { minSigners: 2, minThreshold: 2 },
    },
    rewards: {
      xp: 200,
      achievement: { id: "two-keys", name: "Dos llaves", icon: "🏅" },
      item: { id: "multisig", name: "Multifirma", icon: "🗝" },
    },
    nextQuest: "first-contract",
  },
  {
    id: 3,
    slug: "first-contract",
    title: "Primer contrato",
    icon: "🔨",
    region: "lumina",
    description: "Escribe, compila y despliega tu primer contrato inteligente de Soroban.",
    story:
      "Lumina necesita reglas que no dependan de confiar en una sola persona. Tu misión: desplegar tu primer contrato inteligente.",
    difficulty: "Intermedia",
    estimatedTime: "25 min",
    xp: 250,
    prerequisites: ["first-payment"],
    objectives: [
      { id: "init", label: "Inicia un contrato Soroban en Rust" },
      { id: "build", label: "Compílalo a WASM" },
      { id: "deploy", label: "Despliégalo en la red de pruebas y obtén el ID del contrato" },
      { id: "invoke", label: "Invoca una función del contrato desplegado" },
    ],
    concepts: ["Rust", "Soroban", "Contratos", "Stellar CLI", "WASM"],
    build: [
      {
        title: "Prepara el proyecto",
        command: "stellar contract init hello-lumina && cd hello-lumina",
      },
      {
        title: "El contrato",
        body: "La plantilla crea contracts/hello-world/src/lib.rs (y una prueba en test.rs). Un contrato es una estructura de Rust con un bloque impl marcado con #[contractimpl].",
        code: `#![no_std]
use soroban_sdk::{contract, contractimpl, vec, Env, String, Vec};

#[contract]
pub struct Contract;

#[contractimpl]
impl Contract {
    pub fn hello(env: Env, to: String) -> Vec<String> {
        vec![&env, String::from_str(&env, "Hello"), to]
    }
}`,
      },
      { title: "Prueba y compila", command: "cargo test\nstellar contract build" },
      {
        title: "Despliega",
        body: "Compila siempre con stellar contract build: desde soroban-sdk 28 un cargo build directo a WASM falla.",
        command:
          "stellar contract deploy --wasm target/wasm32v1-none/release/hello_world.wasm --source-account builder --network testnet",
      },
      {
        title: "Invoca",
        command:
          "stellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- hello --to Lumina",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "¿Qué se despliega?",
        body: "Subes un archivo WASM al registro y creas una instancia del contrato. Esa instancia recibe una dirección que comienza con C...: es el ID del contrato.",
      },
      {
        level: "Orientación",
        title: "Herramientas necesarias",
        body: "Necesitas Rust con el objetivo wasm32v1-none (rustup target add wasm32v1-none) y la CLI `stellar`. `stellar contract init` prepara el proyecto.",
      },
      {
        level: "Pseudocódigo",
        title: "El proceso",
        body: "iniciar proyecto -> escribir contrato -> compilar con stellar contract build -> desplegar WASM -> obtener ID del contrato -> invocar función",
      },
      {
        level: "Código",
        title: "Comando de despliegue",
        body: "Si no encuentras el archivo compilado, lista primero target/*/release/*.wasm.",
        code: "stellar contract build\nls target/wasm32v1-none/release/*.wasm\nstellar contract deploy --wasm <path>.wasm --source-account builder --network testnet",
      },
    ],
    verification: {
      github: { bonusXp: 25, minCommits: 1 },
      type: "CONTRACT_EXISTS",
      inputLabel: "ID del contrato",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que el contrato exista en Soroban y que lo haya desplegado tu cuenta registrada.",
    },
    rewards: {
      xp: 250,
      achievement: { id: "first-deployment", name: "Primer despliegue", icon: "🏅" },
      item: { id: "soroban-sdk", name: "Soroban SDK", icon: "📦" },
    },
    nextQuest: "the-archive",
  },
  {
    id: 4,
    slug: "the-archive",
    title: "El archivo de Lumina",
    icon: "📜",
    region: "lumina",
    description: "Paga el alquiler del almacenamiento: extiende la vida (TTL) de tu contrato.",
    story:
      "En Lumina nada se guarda gratis para siempre. El archivista avisa: si nadie paga el alquiler, los registros pasan al archivo y hay que restaurarlos antes de volver a usarlos.",
    difficulty: "Intermedia",
    estimatedTime: "20 min",
    xp: 300,
    prerequisites: ["first-contract"],
    objectives: [
      { id: "ttl", label: "Entiende qué es el TTL de una entrada de almacenamiento" },
      { id: "store", label: "Guarda un registro y extiende su TTL desde el contrato" },
      { id: "deploy", label: "Despliega el contrato desde tu cuenta" },
      { id: "extend", label: "Deja la instancia viva al menos 30 días" },
    ],
    concepts: ["Almacenamiento", "TTL", "Alquiler", "Archivo de estado", "extend_ttl"],
    build: [
      {
        title: "El alquiler del almacenamiento",
        body: "Cada entrada (la instancia del contrato, su código y cada dato) tiene un TTL: cuántos registros (ledgers, ~5 s cada uno) le quedan de vida. Al desplegar, la instancia recibe unos 7 días. Cuando el TTL llega a 0 la entrada se archiva y hay que restaurarla (stellar contract restore) antes de usarla.",
      },
      {
        title: "Extiende desde el contrato",
        body: "extend_ttl(umbral, extender_a) solo paga si quedan menos registros que el umbral, y deja la entrada viva hasta extender_a. Así no pagas en cada llamada.",
        code: `const MONTH: u32 = 535_680; // ~30 días
const THRESHOLD: u32 = MONTH - 17_280; // extiende si quedan < ~29 días

pub fn store(env: Env, key: Symbol, value: String) {
    let k = DataKey::Record(key);
    env.storage().persistent().set(&k, &value);
    env.storage().persistent().extend_ttl(&k, THRESHOLD, MONTH);
    env.storage().instance().extend_ttl(THRESHOLD, MONTH);
}`,
      },
      {
        title: "Despliega y guarda un registro",
        command:
          'stellar contract deploy --wasm target/wasm32v1-none/release/archive.wasm --source-account builder --network testnet\nstellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- store --key mapa --value "Lumina"',
      },
      {
        title: "O extiende desde la CLI",
        body: "Cualquiera puede pagar el alquiler de una entrada, sin tocar el código:",
        command:
          "stellar contract extend --id CONTRACT_ID --ledgers-to-extend 535680 --durability persistent --source-account builder --network testnet",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "Tres tipos de almacenamiento",
        body: "temporary: barato y desaparece al vencer. persistent: se archiva al vencer y se puede restaurar. instance: vive con el contrato y comparte su TTL. Elegir bien es parte del diseño.",
      },
      {
        level: "Orientación",
        title: "¿Cuánto le queda?",
        body: "stellar contract info muestra el contrato; el TTL de la instancia lo ves en stellar.expert o leyendo la entrada con getLedgerEntries (campo liveUntilLedgerSeq).",
      },
      {
        level: "Pseudocódigo",
        title: "El proceso",
        body: "store(clave, valor) -> guardar persistente -> extend_ttl del dato -> extend_ttl de la instancia -> desplegar -> invocar store",
      },
      {
        level: "Código",
        title: "Una función para el alquiler",
        code: `pub fn bump(env: Env) {
    env.storage().instance().extend_ttl(THRESHOLD, MONTH);
}`,
        body: "Exponer bump() permite que cualquiera mantenga vivo tu contrato pagando la tarifa.",
      },
    ],
    verification: {
      github: { bonusXp: 50, minCommits: 2 },
      type: "STORAGE_TTL",
      inputLabel: "ID del contrato",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que tu cuenta desplegó el contrato y que a su instancia le quedan al menos 500 000 registros de vida (≈29 días); por defecto recibe unos 7.",
      ttl: { minLedgers: 500_000 },
    },
    rewards: {
      xp: 300,
      achievement: { id: "rent-paid", name: "Alquiler al día", icon: "🏅" },
      item: { id: "state-archive", name: "Archivo de estado", icon: "📜" },
    },
    nextQuest: "the-freelancer",
  },
  {
    id: 5,
    slug: "the-freelancer",
    title: "El trabajo independiente",
    icon: "🔒",
    region: "lumina",
    description: "Crea un contrato de custodia con depósito, liberación y cancelación.",
    story:
      "Kael terminó un trabajo. Su cliente quiere recibirlo y Kael quiere cobrar. Ninguno confía en el otro. Necesitan un contrato de custodia.",
    difficulty: "Difícil",
    estimatedTime: "35 min",
    xp: 500,
    prerequisites: ["first-contract"],
    objectives: [
      { id: "compiled", label: "Contrato compilado" },
      { id: "deployed", label: "Contrato desplegado en la red de pruebas" },
      { id: "auth", label: "Autorización implementada con require_auth" },
      { id: "deposit", label: "Como cliente, deposita los fondos con deposit()" },
      { id: "release", label: "Libéralos a quien hizo el trabajo con release()" },
    ],
    concepts: [
      "Almacenamiento de contratos",
      "Autorización",
      "Interfaz de tokens",
      "Rust",
      "Soroban SDK",
      "Pruebas",
    ],
    build: [
      {
        title: "Cómo funciona el acuerdo",
        body: "CLIENTE → CUSTODIA (100 USDC) → TRABAJADOR. El contrato retiene los fondos y solo la parte autorizada puede moverlos.",
      },
      {
        title: "Estado y constructor",
        code: `#[contracttype]
pub enum DataKey { Client, Worker, Token, Amount, Funded }

pub fn __constructor(env: Env, client: Address, worker: Address, token: Address, amount: i128) {
    assert!(amount > 0, "el monto debe ser positivo");
    let storage = env.storage().instance();
    storage.set(&DataKey::Client, &client);
    storage.set(&DataKey::Worker, &worker);
    storage.set(&DataKey::Token, &token);
    storage.set(&DataKey::Amount, &amount);
    storage.set(&DataKey::Funded, &false);
}`,
      },
      {
        title: "deposit()",
        body: "El monto se fija al crear el acuerdo; deposit() lo toma del almacenamiento para que el cliente no pueda depositar menos.",
        code: `pub fn deposit(env: Env) {
    let client: Address = env.storage().instance().get(&DataKey::Client).unwrap();
    client.require_auth();
    let token: Address = env.storage().instance().get(&DataKey::Token).unwrap();
    let amount: i128 = env.storage().instance().get(&DataKey::Amount).unwrap();
    token::Client::new(&env, &token)
        .transfer(&client, &env.current_contract_address(), &amount);
    env.storage().instance().set(&DataKey::Funded, &true);
}`,
      },
      {
        title: "release() y cancel()",
        body: "release() envía el monto a quien hizo el trabajo y solo el cliente puede invocarla. cancel() devuelve los fondos al cliente y requiere la firma de quien trabaja, que así renuncia al pago. Ambas marcan Funded en false para que los fondos no se muevan dos veces.",
      },
      { title: "Pruébalo", command: "cargo test" },
      {
        title: "Despliega con las condiciones del acuerdo",
        body: "El constructor fija cliente, quien trabaja (worker), token y monto. Usa XLM nativo: su contrato de token se obtiene con stellar contract id asset.",
        command:
          "stellar contract deploy --wasm target/wasm32v1-none/release/escrow.wasm --source-account builder --network testnet -- --client $(stellar keys address builder) --worker $(stellar keys address nova) --token $(stellar contract id asset --asset native --network testnet) --amount 10000000",
      },
      {
        title: "Deposita y libera",
        body: "Como cliente, invoca ambas funciones desde tu cuenta registrada.",
        command:
          "stellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- deposit\nstellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- release",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "¿Por qué require_auth?",
        body: "Cualquiera puede invocar una función pública. require_auth() comprueba que se firmó con esa dirección; así, solo el cliente puede liberar los fondos.",
      },
      {
        level: "Orientación",
        title: "Mover tokens",
        body: "Usa el cliente de tokens SEP-41 (soroban_sdk::token::Client). La dirección del contrato — env.current_contract_address() — mantiene el saldo en custodia. En la red de pruebas puedes usar el contrato del XLM nativo: stellar contract id asset --asset native --network testnet.",
      },
      {
        level: "Pseudocódigo",
        title: "El proceso",
        body: "init(cliente, worker, token, cantidad) -> deposit: autorización del cliente + ingreso -> release: autorización + fondos en custodia + pago a quien trabaja -> cancel: autorización + devolución al cliente",
      },
      {
        level: "Código",
        title: "release()",
        body: "El cliente autoriza, el contrato comprueba que haya fondos en custodia y luego paga a quien hizo el trabajo.",
        code: `pub fn release(env: Env) {
    let client: Address = env.storage().instance().get(&DataKey::Client).unwrap();
    client.require_auth();
    let funded: bool = env.storage().instance().get(&DataKey::Funded).unwrap_or(false);
    if !funded {
        panic!("no hay fondos en custodia");
    }
    env.storage().instance().set(&DataKey::Funded, &false);
    let worker: Address = env.storage().instance().get(&DataKey::Worker).unwrap();
    let token: Address = env.storage().instance().get(&DataKey::Token).unwrap();
    let amount: i128 = env.storage().instance().get(&DataKey::Amount).unwrap();
    token::Client::new(&env, &token)
        .transfer(&env.current_contract_address(), &worker, &amount);
}`,
      },
    ],
    verification: {
      github: { bonusXp: 50, minCommits: 3 },
      type: "CONTRACT_CALL",
      inputLabel: "ID del contrato de custodia",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que tu cuenta desplegó el contrato, que depositaste fondos en él y que el contrato los entregó. Debe ser un despliegue nuevo, distinto al de misiones anteriores.",
    },
    rewards: {
      xp: 500,
      achievement: { id: "trust-nobody", name: "No confíes en nadie", icon: "🏅" },
      item: { id: "escrow-key", name: "Clave de custodia", icon: "🔐" },
    },
    nextQuest: "the-relay",
  },
  {
    id: 6,
    slug: "the-relay",
    title: "Contratos que conversan",
    icon: "📡",
    region: "lumina",
    description: "Haz que uno de tus contratos llame a otro y pruébalo con su autorización.",
    story:
      "Las torres de Lumina se avisan entre sí sin intervención humana. Construye un faro que registre quién lo llama y un repetidor que lo llame en su propio nombre.",
    difficulty: "Intermedia",
    estimatedTime: "30 min",
    xp: 500,
    prerequisites: ["the-freelancer"],
    objectives: [
      { id: "beacon", label: "Despliega el faro: registra y emite quién lo llamó" },
      { id: "relay", label: "Despliega el repetidor: llama al faro desde otro contrato" },
      { id: "auth", label: "El faro exige require_auth() de quien llama" },
      { id: "call", label: "Invoca el repetidor para que el faro registre su dirección" },
    ],
    concepts: [
      "Llamadas entre contratos",
      "contractclient",
      "Autorización de contratos",
      "Eventos",
    ],
    build: [
      {
        title: "El faro (beacon)",
        body: "ping(from) exige la firma de from. Si from es un contrato, require_auth() solo pasa cuando ese contrato es quien llama directamente: nadie puede hacerse pasar por él.",
        code: `#[contractevent]
pub struct Pinged {
    #[topic]
    pub from: Address,
    pub count: u32,
}

pub fn ping(env: Env, from: Address) -> u32 {
    from.require_auth();
    let key = DataKey::Pings(from.clone());
    let count: u32 = env.storage().persistent().get(&key).unwrap_or(0) + 1;
    env.storage().persistent().set(&key, &count);
    Pinged { from, count }.publish(&env);
    count
}`,
      },
      {
        title: "El repetidor (relay)",
        body: "Declara solo la interfaz que usas con #[contractclient] y llama al faro en nombre del propio contrato.",
        code: `#[contractclient(name = "BeaconClient")]
pub trait BeaconInterface {
    fn ping(env: Env, from: Address) -> u32;
}

pub fn relay(env: Env, beacon: Address) -> u32 {
    BeaconClient::new(&env, &beacon).ping(&env.current_contract_address())
}`,
      },
      {
        title: "Despliega los dos y conéctalos",
        command:
          "stellar contract deploy --wasm target/wasm32v1-none/release/beacon.wasm --source-account builder --network testnet\nstellar contract deploy --wasm target/wasm32v1-none/release/relay.wasm --source-account builder --network testnet\nstellar contract invoke --id RELAY_ID --source-account builder --network testnet -- relay --beacon BEACON_ID",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "Un contrato también firma",
        body: "Cuando un contrato llama a otro, queda autorizado como invocador directo: require_auth() sobre su dirección pasa sin firmas extra. Si alguien intenta usar esa dirección desde fuera, falla.",
      },
      {
        level: "Orientación",
        title: "Dos proyectos o uno",
        body: "Puedes tener ambos contratos en el mismo workspace (contracts/beacon y contracts/relay) y compilarlos juntos con stellar contract build.",
      },
      {
        level: "Pseudocódigo",
        title: "El proceso",
        body: "desplegar faro -> desplegar repetidor -> invocar relay(faro) -> el repetidor llama ping(su dirección) -> el faro autoriza, cuenta y emite pinged",
      },
      {
        level: "Código",
        title: "Si quieres el WASM del faro",
        body: "contractimport! genera el cliente a partir del WASM compilado, en vez de escribir el trait a mano:",
        code: `mod beacon {
    soroban_sdk::contractimport!(file = "../../target/wasm32v1-none/release/beacon.wasm");
}`,
      },
    ],
    verification: {
      github: { bonusXp: 75, minCommits: 3 },
      type: "EVENT_EMITTED",
      inputLabel: "ID del contrato faro (beacon)",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que tu cuenta desplegó el faro y que, en los últimos 7 días, emitió pinged con la dirección de otro contrato desplegado por tu cuenta como primer #[topic].",
      events: [
        {
          names: ["pinged"],
          minAccounts: 1,
          deployedByPlayer: true,
          label:
            "un evento pinged cuyo #[topic] sea otro contrato desplegado por tu cuenta (invoca el repetidor)",
        },
      ],
    },
    rewards: {
      xp: 500,
      achievement: { id: "contracts-talk", name: "Torres conectadas", icon: "🏅" },
      item: { id: "contract-client", name: "Cliente de contratos", icon: "📡" },
    },
    nextQuest: "the-upgrade",
  },
  {
    id: 7,
    slug: "the-upgrade",
    title: "La actualización",
    icon: "♻",
    region: "lumina",
    description: "Actualiza el código de un contrato desplegado sin perder su estado.",
    story:
      "El contador de visitantes de Lumina tiene un error y ya guarda miles de visitas. No puedes desplegar uno nuevo y empezar de cero: hay que cambiar su código en el lugar.",
    difficulty: "Difícil",
    estimatedTime: "30 min",
    xp: 600,
    prerequisites: ["the-freelancer"],
    objectives: [
      { id: "v1", label: "Despliega la versión 1 con una función upgrade protegida" },
      { id: "state", label: "Guarda estado (incrementa el contador)" },
      { id: "upload", label: "Sube el WASM de la versión 2 a la red" },
      { id: "upgrade", label: "Actualiza el contrato y comprueba que el estado sigue ahí" },
    ],
    concepts: ["Actualizaciones", "Hash de WASM", "Control de acceso", "Migraciones"],
    build: [
      {
        title: "upgrade() protegida",
        body: "Solo quien administra puede cambiar el código. El cambio se aplica cuando la invocación termina bien; el ID, el saldo y el almacenamiento se conservan.",
        code: `pub fn upgrade(env: Env, new_wasm_hash: BytesN<32>) {
    let admin: Address = env.storage().instance().get(&DataKey::Admin).unwrap();
    admin.require_auth();
    env.deployer()
        .update_current_contract(ContractExecutable::Wasm(new_wasm_hash.clone()));
    Upgraded { admin, wasm_hash: new_wasm_hash }.publish(&env);
}`,
      },
      {
        title: "Dos versiones del mismo contrato",
        body: 'version() devuelve 1 en la primera versión y 2 en la segunda. Una forma cómoda es una feature de Cargo: if cfg!(feature = "v2") { 2 } else { 1 }.',
      },
      {
        title: "Despliega la versión 1 y guarda estado",
        command:
          "stellar contract build\nstellar contract deploy --wasm target/wasm32v1-none/release/upgradable.wasm --source-account builder --network testnet -- --admin $(stellar keys address builder)\nstellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- increment",
      },
      {
        title: "Sube la versión 2 y actualiza",
        body: "upload devuelve el hash del WASM nuevo; ese hash es el argumento de upgrade.",
        command:
          "stellar contract build --features v2\nstellar contract upload --wasm target/wasm32v1-none/release/upgradable.wasm --source-account builder --network testnet\nstellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- upgrade --new_wasm_hash WASM_HASH\nstellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- count",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "Código y estado van por separado",
        body: "Un contrato es una instancia (ID y almacenamiento) que apunta a un WASM por su hash. Actualizar cambia solo ese puntero: los datos se quedan.",
      },
      {
        level: "Orientación",
        title: "El constructor no vuelve a correr",
        body: "__constructor se ejecuta una sola vez, al desplegar. Si la versión 2 necesita datos nuevos, agrega una función de migración que los inicialice.",
      },
      {
        level: "Pseudocódigo",
        title: "El proceso",
        body: "desplegar v1(admin) -> increment -> compilar v2 -> upload v2 -> upgrade(hash v2) con la firma del admin -> version() == 2 y count conserva su valor",
      },
      {
        level: "Código",
        title: "Importa ContractExecutable",
        code: "use soroban_sdk::{contract, contractevent, contractimpl, contracttype, Address, BytesN, ContractExecutable, Env};",
        body: "En soroban-sdk 29, update_current_contract_wasm quedó obsoleta: usa update_current_contract con ContractExecutable::Wasm.",
      },
    ],
    verification: {
      github: { bonusXp: 75, minCommits: 3 },
      type: "CONTRACT_UPGRADED",
      inputLabel: "ID del contrato actualizado",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que tu cuenta desplegó el contrato, que hoy ejecuta un WASM distinto al de su creación y que version() devuelve 2 o más.",
      upgrade: { versionFn: "version", minVersion: 2 },
    },
    rewards: {
      xp: 600,
      achievement: { id: "hot-swap", name: "Cambio en caliente", icon: "🏅" },
      item: { id: "upgrade-key", name: "Llave de actualización", icon: "♻" },
    },
    nextQuest: "passkey-account",
  },
  {
    id: 8,
    slug: "passkey-account",
    title: "La llave sin contraseña",
    icon: "🫆",
    region: "lumina",
    description: "Crea una cuenta inteligente que se autoriza con una passkey (WebAuthn).",
    story:
      "En Lumina nadie debería perder sus fondos por perder una frase secreta. Construye una cuenta que se abra con la huella o el rostro, como cualquier inicio de sesión moderno.",
    difficulty: "Difícil",
    estimatedTime: "50 min",
    xp: 750,
    prerequisites: ["the-relay"],
    objectives: [
      { id: "contract", label: "Escribe un contrato de cuenta con __check_auth" },
      { id: "key", label: "Regístrale la llave pública P-256 de una passkey" },
      { id: "fund", label: "Envía tokens a la dirección de la cuenta inteligente" },
      { id: "spend", label: "Haz que pague: transfer del token firmado con la passkey" },
    ],
    concepts: ["Cuentas inteligentes", "__check_auth", "Passkeys", "WebAuthn", "secp256r1"],
    build: [
      {
        title: "Qué es una cuenta inteligente",
        body: "Una dirección C… puede tener fondos y autorizar operaciones como una cuenta G…. Cuando su require_auth() se dispara sin que ella sea quien llama, el protocolo invoca su __check_auth: el contrato decide qué firma acepta. Aquí, una passkey.",
      },
      {
        title: "Qué firma una passkey",
        body: "El navegador (navigator.credentials.get) devuelve authenticatorData, clientDataJSON —que incluye el challenge— y una firma ECDSA P-256 sobre authenticatorData || sha256(clientDataJSON). El challenge debe ser el payload de la autorización en base64url.",
      },
      {
        title: "__check_auth",
        code: `#[contracttype]
pub struct Signature {
    pub authenticator_data: Bytes,
    pub client_data_json: Bytes,
    pub signature: BytesN<64>, // r || s, con s normalizado (low-S)
}

#[contractimpl]
impl CustomAccountInterface for PasskeyAccount {
    type Signature = Signature;
    type Error = AccountError;

    fn __check_auth(env: Env, signature_payload: Hash<32>, signature: Signature,
                    _auth_contexts: Vec<Context>) -> Result<(), AccountError> {
        // 1. clientDataJSON debe traer "challenge":"<base64url(signature_payload)>"
        // 2. digest = sha256(authenticator_data || sha256(client_data_json))
        let mut message = signature.authenticator_data.clone();
        message.append(&env.crypto().sha256(&signature.client_data_json).into());
        let digest = env.crypto().sha256(&message);
        let public_key: BytesN<65> = env.storage().instance().get(&DataKey::PublicKey).unwrap();
        env.crypto().secp256r1_verify(&public_key, &digest, &signature.signature);
        Ok(())
    }
}`,
      },
      {
        title: "Despliega con la llave de la passkey",
        body: "La llave pública va sin comprimir: 0x04 || x || y (65 bytes, en hexadecimal). Luego envía XLM a la cuenta inteligente desde tu cuenta.",
        command:
          "stellar contract deploy --wasm target/wasm32v1-none/release/passkey_account.wasm --source-account builder --network testnet -- --public_key 04...\nstellar contract invoke --id $(stellar contract id asset --asset native --network testnet) --source-account builder --network testnet -- transfer --from $(stellar keys address builder) --to SMART_ACCOUNT_ID --amount 50000000",
      },
      {
        title: "Que la cuenta pague",
        body: "Desde tu cuenta builder, invoca transfer del token de XLM con from = la cuenta inteligente. Simula para obtener la entrada de autorización, firma su payload con la passkey, vuelve a simular y envía. Tu cuenta paga la comisión; la cuenta inteligente autoriza el gasto.",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "Por qué no basta con que el contrato llame",
        body: "Si la cuenta inteligente invocara al token ella misma, quedaría autorizada como invocadora directa y __check_auth no correría. Por eso la verificación exige que tu cuenta G… llame al token directamente con from = la cuenta inteligente.",
      },
      {
        level: "Orientación",
        title: "Herramientas",
        body: "En el navegador, passkey-kit (npm) crea la passkey y firma entradas de autorización. Para producción, OpenZeppelin ofrece stellar-accounts con verificadores WebAuthn y políticas. Para probar sin navegador sirve una llave P-256 de software que firme igual que una passkey.",
      },
      {
        level: "Pseudocódigo",
        title: "Firmar la entrada",
        body: "simular transfer -> tomar la entrada de auth de la cuenta inteligente -> fijar su vencimiento -> payload = sha256(HashIdPreimage SOROBAN_AUTHORIZATION) -> challenge = base64url(payload) -> firmar con la passkey -> poner Signature como credencial -> simular de nuevo -> enviar",
      },
      {
        level: "Código",
        title: "El payload con el SDK de JavaScript",
        code: `const preimage = xdr.HashIdPreimage.envelopeTypeSorobanAuthorization(
  new xdr.HashIdPreimageSorobanAuthorization({
    networkId: hash(Buffer.from(Networks.TESTNET)),
    nonce: creds.nonce,
    signatureExpirationLedger: expiration,
    invocation: entry.rootInvocation,
  }),
);
const payload = hash(Buffer.from(preimage.toXDR())); // challenge de la passkey`,
        body: "Soroban solo acepta firmas low-S: si s es mayor que n/2, usa n − s.",
      },
    ],
    verification: {
      github: { bonusXp: 100, minCommits: 3 },
      type: "SMART_ACCOUNT",
      inputLabel: "ID de tu cuenta inteligente",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que tu cuenta desplegó la cuenta inteligente y que, desde tu cuenta, se invocó transfer de un token con from = la cuenta inteligente y salieron fondos de ella: el protocolo tuvo que pedir su __check_auth.",
    },
    rewards: {
      xp: 750,
      achievement: { id: "passwordless", name: "Sin contraseña", icon: "🏅" },
      item: { id: "smart-account", name: "Cuenta inteligente", icon: "🫆" },
    },
    nextQuest: "mini-boss",
  },
  {
    id: 9,
    slug: "mini-boss",
    title: "Minijefe — La puerta de entradas",
    icon: "👾",
    region: "boss",
    description: "Sin tutorial. Crea un contrato completo de venta de entradas.",
    story:
      "La puerta de Lumina solo se abre para quienes pagaron. Esta vez no hay instrucciones paso a paso: combina todo lo aprendido.",
    difficulty: "Jefe",
    estimatedTime: "45 min",
    xp: 1500,
    prerequisites: ["the-freelancer"],
    objectives: [
      { id: "pay", label: "Una persona paga con un token (activo similar a USDC)" },
      { id: "verify", label: "El contrato verifica el pago" },
      { id: "ticket", label: "Se genera una entrada" },
      { id: "owner", label: "La propiedad se registra en la cadena" },
      { id: "event", label: "Se emite un evento de compra" },
    ],
    concepts: ["Interfaz de tokens", "Eventos", "Almacenamiento", "Autorización", "Pruebas"],
    build: [
      {
        title: "El problema",
        body: "Conectar billetera → pagar USDC → verificar pago en el contrato → generar entrada → registrar propiedad. Esa es toda la consigna, sin guía paso a paso.",
      },
      {
        title: "Reglas del desafío",
        body: "Despliega en la red de pruebas, compra al menos una entrada desde otra cuenta y permite consultar su propiedad. Requisito técnico: cada compra emite el evento #[contractevent] TicketBought con la cuenta compradora como #[topic].",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "¿Qué es una entrada?",
        body: "Una entrada es un registro que asocia un ID con la dirección de quien la posee. No necesitas un estándar NFT para demostrar la propiedad.",
      },
      {
        level: "Orientación",
        title: "Por dónde empezar",
        body: "Reutiliza el patrón de transferencia del contrato de custodia y crea buy() para recibir tokens y guardar quién la posee.",
      },
      {
        level: "Pseudocódigo",
        title: "buy()",
        body: "buy(cuenta compradora): autorizar -> transferir token al contrato -> crear id -> guardar titular -> emitir evento -> devolver id",
      },
      {
        level: "Código",
        title: "Emitir el evento",
        body: "Declara el evento con #[contractevent]: el nombre (ticket_bought) y los campos #[topic] forman los temas que usan los indexadores para filtrarlo.",
        code: `#[contractevent]
pub struct TicketBought {
    #[topic]
    pub buyer: Address,
    pub id: u32,
}

// dentro de buy():
TicketBought { buyer: buyer.clone(), id }.publish(&env);`,
      },
    ],
    verification: {
      github: { bonusXp: 75, minCommits: 3 },
      type: "EVENT_EMITTED",
      inputLabel: "ID del contrato de entradas",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que tu cuenta desplegó el contrato y que, en los últimos 7 días, emitió el evento ticket_bought por una compra hecha desde otra cuenta.",
      events: [
        {
          names: ["ticket_bought"],
          minAccounts: 1,
          excludePlayer: true,
          label: "una entrada comprada desde otra cuenta (evento ticket_bought)",
        },
      ],
    },
    rewards: {
      xp: 1500,
      achievement: { id: "soroban-builder", name: "Sello de Soroban", icon: "👑" },
      item: { id: "testing", name: "Pruebas", icon: "🧪" },
    },
    nextQuest: "asset-forge",
  },
  {
    id: 10,
    slug: "asset-forge",
    title: "Forja de activos",
    icon: "⚒",
    region: "lumina",
    description:
      "Tokeniza un activo del mundo real, publícalo como contrato y transfiere una fracción.",
    story:
      "Atlas posee un taller valuado en 10 000 USD y quiere dividir su propiedad en 1 000 partes digitales para vender algunas a Mira.",
    difficulty: "Difícil",
    estimatedTime: "30 min",
    xp: 500,
    prerequisites: ["mini-boss"],
    objectives: [
      { id: "trust", label: "Crea las cuentas de Atlas y Mira con su línea de confianza" },
      { id: "mint", label: "Emite exactamente 1 000 unidades desde tu cuenta" },
      { id: "sac", label: "Despliega el Stellar Asset Contract (SAC) del activo" },
      { id: "transfer", label: "Transfiere una fracción a Mira mediante el SAC" },
    ],
    concepts: [
      "Activos de Stellar",
      "Líneas de confianza",
      "Emisión",
      "Stellar Asset Contract",
      "SEP-41",
    ],
    build: [
      {
        title: "El plan de Atlas",
        body: "Tu cuenta builder será la emisora del activo ATLAS. En Stellar un activo se identifica como CÓDIGO:EMISOR y nadie puede recibirlo sin antes abrir una línea de confianza. El emisor no guarda saldo: cada unidad que envía se crea en ese momento.",
      },
      {
        title: "Crea las cuentas de Atlas y Mira",
        command:
          "stellar keys generate atlas --network testnet --fund\nstellar keys generate mira --network testnet --fund",
      },
      {
        title: "Abre las líneas de confianza",
        command:
          "stellar tx new change-trust --source-account atlas --line ATLAS:$(stellar keys address builder) --network testnet\nstellar tx new change-trust --source-account mira --line ATLAS:$(stellar keys address builder) --network testnet",
      },
      {
        title: "Emite 1 000 ATLAS",
        body: "Las cantidades van en unidades mínimas: 1 000 ATLAS = 10 000 000 000.",
        command:
          "stellar tx new payment --source-account builder --destination $(stellar keys address atlas) --asset ATLAS:$(stellar keys address builder) --amount 10000000000 --network testnet",
      },
      {
        title: "Publica el activo como contrato",
        body: "El SAC expone ATLAS con la interfaz de tokens SEP-41, para que cualquier contrato de Soroban pueda usarlo. Guarda el ID que imprime el segundo comando.",
        command:
          "stellar contract asset deploy --asset ATLAS:$(stellar keys address builder) --source-account builder --network testnet\nstellar contract id asset --asset ATLAS:$(stellar keys address builder) --network testnet",
      },
      {
        title: "Vende una fracción a Mira",
        body: "Atlas transfiere 250 ATLAS usando el contrato, no un pago clásico.",
        command:
          "stellar contract invoke --id SAC_ID --source-account atlas --network testnet -- transfer --from $(stellar keys address atlas) --to $(stellar keys address mira) --amount 2500000000",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "Activo clásico y contrato",
        body: "El activo vive en el registro de Stellar (saldos, líneas de confianza). Su Stellar Asset Contract es la puerta de entrada desde Soroban: balance, transfer y approve sobre esos mismos saldos.",
      },
      {
        level: "Orientación",
        title: "Errores frecuentes",
        body: "op_no_trust significa que el destino no abrió la línea de confianza. Si el suministro no da 1 000 exactos, revisa que no hayas emitido dos veces: las unidades emitidas no se pueden deshacer, pero puedes devolverlas al emisor para quemarlas.",
      },
      {
        level: "Pseudocódigo",
        title: "El proceso",
        body: "crear cuentas -> líneas de confianza -> pago del emisor (emisión) -> desplegar el SAC -> transfer a través del SAC",
      },
      {
        level: "Código",
        title: "Quemar el excedente",
        body: "Enviar unidades de vuelta al emisor las saca de circulación:",
        code: "stellar tx new payment --source-account atlas --destination $(stellar keys address builder) --asset ATLAS:$(stellar keys address builder) --amount <exceso> --network testnet",
      },
    ],
    verification: {
      type: "ASSET_ISSUED",
      inputLabel: "ID del Stellar Asset Contract",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que sea el SAC de un activo emitido por tu cuenta, que esté desplegado, que circulen exactamente 1 000 unidades y que estén repartidas en al menos 2 cuentas.",
      asset: { supply: 1000, minHolders: 2 },
    },
    rewards: {
      xp: 500,
      achievement: { id: "token-smith", name: "Forja de tokens", icon: "🏅" },
      item: { id: "asset-contract", name: "Stellar Asset Contract", icon: "⚒" },
    },
    nextQuest: "your-own-coin",
  },
  {
    id: 11,
    slug: "your-own-coin",
    title: "Tu propia moneda",
    icon: "🪙",
    region: "lumina",
    description: "Crea un token SEP-41 propio con la librería de OpenZeppelin para Stellar.",
    story:
      "Mira quiere una moneda para el observatorio: que la comunidad la use en cualquier contrato de Soroban, pero que solo el observatorio pueda emitirla.",
    difficulty: "Intermedia",
    estimatedTime: "30 min",
    xp: 500,
    prerequisites: ["asset-forge"],
    objectives: [
      { id: "lib", label: "Agrega OpenZeppelin Stellar Contracts al proyecto" },
      { id: "sep41", label: "Implementa la interfaz SEP-41 con FungibleToken" },
      { id: "owner", label: "Protege mint con la propiedad del contrato (Ownable)" },
      { id: "mint", label: "Emite tokens y transfiérelos a otra cuenta" },
    ],
    concepts: ["SEP-41", "OpenZeppelin", "Tokens", "Ownable", "Eventos"],
    build: [
      {
        title: "Por qué una librería",
        body: "SEP-41 es la interfaz de tokens de Soroban: balance, transfer, approve, allowance, burn y metadatos. OpenZeppelin Stellar Contracts la implementa auditada, con sus eventos y el manejo de TTL de saldos y permisos; tú solo decides las reglas propias, como quién emite.",
      },
      {
        title: "Dependencias",
        body: "OpenZeppelin 0.8 depende de soroban-sdk 28: fija esa versión en el Cargo.toml del contrato aunque tu workspace use otra (Cargo admite ambas).",
        code: `[dependencies]
soroban-sdk = "28.0.0"
stellar-tokens = "=0.8.0"
stellar-access = "=0.8.0"
stellar-macros = "=0.8.0"`,
      },
      {
        title: "El token",
        code: `use soroban_sdk::{contract, contractimpl, Address, Env, MuxedAddress, String};
use stellar_access::ownable::{self, Ownable};
use stellar_macros::only_owner;
use stellar_tokens::fungible::{burnable::FungibleBurnable, Base, Compose, FungibleToken};

#[contract]
pub struct LumenToken;

#[contractimpl]
impl LumenToken {
    pub fn __constructor(e: &Env, owner: Address, name: String, symbol: String) {
        Base::set_metadata(e, 7, name, symbol);
        ownable::set_owner(e, &owner);
    }

    #[only_owner]
    pub fn mint(e: &Env, to: Address, amount: i128) {
        Base::mint(e, &to, amount);
    }
}

#[contractimpl(contracttrait)]
impl FungibleToken for LumenToken {
    type ContractType = Compose<(Base,)>;
}

#[contractimpl(contracttrait)]
impl FungibleBurnable for LumenToken {}

#[contractimpl(contracttrait)]
impl Ownable for LumenToken {}`,
      },
      {
        title: "Despliega, emite y transfiere",
        command:
          "stellar contract build\nstellar contract deploy --wasm target/wasm32v1-none/release/lumen_token.wasm --source-account builder --network testnet -- --owner $(stellar keys address builder) --name Lumen --symbol LUM\nstellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- mint --to $(stellar keys address builder) --amount 10000000000\nstellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- transfer --from $(stellar keys address builder) --to $(stellar keys address nova) --amount 2500000000",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "Activo clásico o token propio",
        body: "En «Forja de activos» el SAC expone un activo clásico con SEP-41. Un token propio es un contrato WASM: puedes agregar reglas (topes, listas de permitidos, pausas) que un activo clásico no tiene.",
      },
      {
        level: "Orientación",
        title: "contracttrait",
        body: "#[contractimpl(contracttrait)] toma las implementaciones por defecto de la librería y las expone como funciones del contrato. Compose<(Base,)> es el token básico; otras combinaciones agregan extensiones como TotalSupply o AllowList.",
      },
      {
        level: "Pseudocódigo",
        title: "El proceso",
        body: "constructor(owner, name, symbol) -> metadatos + propietario -> mint solo del propietario -> transfer entre cuentas -> eventos mint y transfer",
      },
      {
        level: "Código",
        title: "Consulta tu token",
        code: "stellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- balance --account $(stellar keys address nova)",
        body: "Las funciones de la librería usan los nombres de parámetro de SEP-41 (account, from, to, spender).",
      },
    ],
    verification: {
      github: { bonusXp: 75, minCommits: 3 },
      type: "TOKEN_SEP41",
      inputLabel: "ID de tu token",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que tu cuenta desplegó el token (un WASM, no el contrato de un activo clásico), que responde la interfaz SEP-41 y que, en los últimos 7 días, emitió los eventos mint y transfer.",
      events: [
        { names: ["mint"], minAccounts: 1, label: "una emisión (evento mint)" },
        { names: ["transfer"], minAccounts: 1, label: "una transferencia (evento transfer)" },
      ],
    },
    rewards: {
      xp: 500,
      achievement: { id: "coin-minter", name: "Casa de moneda", icon: "🏅" },
      item: { id: "sep41-token", name: "Token SEP-41", icon: "🪙" },
    },
    nextQuest: "fund-the-impossible",
  },
  {
    id: 12,
    slug: "fund-the-impossible",
    title: "Financia lo imposible",
    icon: "🏦",
    region: "lumina",
    description:
      "Crea un contrato de financiamiento colectivo con meta, plazo, retiro y devoluciones.",
    story:
      "Mira quiere construir el primer observatorio de Lumina y necesita reunir fondos de la comunidad. Si no llega a la meta a tiempo, cada persona debe recuperar su aporte.",
    difficulty: "Difícil",
    estimatedTime: "40 min",
    xp: 750,
    prerequisites: ["asset-forge"],
    objectives: [
      { id: "contribute", label: "Cualquiera puede aportar antes del plazo" },
      { id: "track", label: "Los aportes se registran por dirección" },
      { id: "goal", label: "Quien creó la campaña retira los fondos si se alcanza la meta" },
      { id: "refund", label: "Si no se alcanza, cada aportante recupera lo suyo tras el plazo" },
      { id: "events", label: "Cada acción emite un evento" },
    ],
    concepts: [
      "Mapas de almacenamiento",
      "Tiempo del registro",
      "Devoluciones",
      "Control de acceso",
      "Eventos",
    ],
    build: [
      {
        title: "Las reglas",
        body: "La campaña guarda creador, token, meta, plazo (timestamp Unix en segundos) y lo recaudado. contribute() solo antes del plazo; withdraw() solo si lo recaudado alcanza la meta; refund() solo después del plazo y si no se alcanzó.",
      },
      {
        title: "Estado y eventos",
        body: "Los eventos se declaran con #[contractevent]: el nombre (contributed, withdrawn, refunded) y el campo #[topic] permiten encontrar cada acción en la cadena.",
        code: `#[contracttype]
pub enum DataKey { Creator, Token, Goal, Deadline, Raised, Withdrawn, Contribution(Address) }

#[contractevent]
pub struct Contributed {
    #[topic]
    pub contributor: Address,
    pub amount: i128,
}`,
      },
      {
        title: "contribute()",
        code: `pub fn contribute(env: Env, contributor: Address, amount: i128) {
    contributor.require_auth();
    assert!(amount > 0, "el aporte debe ser positivo");
    let deadline: u64 = env.storage().instance().get(&DataKey::Deadline).unwrap();
    assert!(env.ledger().timestamp() < deadline, "la campaña terminó");

    let token: Address = env.storage().instance().get(&DataKey::Token).unwrap();
    token::Client::new(&env, &token).transfer(&contributor, &env.current_contract_address(), &amount);

    let key = DataKey::Contribution(contributor.clone());
    let previous: i128 = env.storage().persistent().get(&key).unwrap_or(0);
    env.storage().persistent().set(&key, &(previous + amount));
    let raised: i128 = env.storage().instance().get(&DataKey::Raised).unwrap();
    env.storage().instance().set(&DataKey::Raised, &(raised + amount));

    Contributed { contributor, amount }.publish(&env);
}`,
      },
      {
        title: "withdraw() y refund()",
        body: "withdraw() exige la firma de quien creó la campaña, que la meta esté cumplida y que no se haya retirado antes; emite Withdrawn. refund(contributor) devuelve el aporte guardado, lo deja en 0 y emite Refunded.",
      },
      {
        title: "Despliega con meta y plazo",
        body: "El plazo es un timestamp Unix. Para «dentro de un día»: en bash $(( $(date +%s) + 86400 )); en PowerShell [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + 86400.",
        command:
          "stellar contract deploy --wasm target/wasm32v1-none/release/crowdfund.wasm --source-account builder --network testnet -- --creator $(stellar keys address builder) --token $(stellar contract id asset --asset native --network testnet) --goal 20000000 --deadline <timestamp>",
      },
      {
        title: "Que la comunidad aporte",
        body: "Usa las cuentas de Atlas y Mira (u otras) para aportar, y luego retira desde tu cuenta.",
        command:
          "stellar contract invoke --id CONTRACT_ID --source-account atlas --network testnet -- contribute --contributor $(stellar keys address atlas) --amount 10000000\nstellar contract invoke --id CONTRACT_ID --source-account mira --network testnet -- contribute --contributor $(stellar keys address mira) --amount 10000000\nstellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- withdraw",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "El tiempo en un contrato",
        body: "env.ledger().timestamp() es la hora de cierre del registro actual. Es la única fuente de tiempo confiable dentro de un contrato.",
      },
      {
        level: "Orientación",
        title: "Un aporte por dirección",
        body: "Usa una variante con datos, DataKey::Contribution(Address), en almacenamiento persistente: cada aportante tiene su propia entrada.",
      },
      {
        level: "Pseudocódigo",
        title: "refund()",
        body: "refund(aportante): plazo vencido -> meta no alcanzada -> leer aporte -> aporte > 0 -> dejarlo en 0 -> transferir de vuelta -> emitir Refunded",
      },
      {
        level: "Código",
        title: "withdraw()",
        body: "Marca el retiro antes de transferir para que no pueda repetirse.",
        code: `pub fn withdraw(env: Env) {
    let creator: Address = env.storage().instance().get(&DataKey::Creator).unwrap();
    creator.require_auth();
    let goal: i128 = env.storage().instance().get(&DataKey::Goal).unwrap();
    let raised: i128 = env.storage().instance().get(&DataKey::Raised).unwrap();
    let withdrawn: bool = env.storage().instance().get(&DataKey::Withdrawn).unwrap();
    assert!(raised >= goal, "todavía no se alcanzó la meta");
    assert!(!withdrawn, "los fondos ya se retiraron");
    env.storage().instance().set(&DataKey::Withdrawn, &true);

    let token: Address = env.storage().instance().get(&DataKey::Token).unwrap();
    token::Client::new(&env, &token).transfer(&env.current_contract_address(), &creator, &raised);
    Withdrawn { creator, amount: raised }.publish(&env);
}`,
      },
    ],
    verification: {
      github: { bonusXp: 75, minCommits: 3 },
      type: "EVENT_EMITTED",
      inputLabel: "ID del contrato de financiamiento colectivo",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que tu cuenta desplegó el contrato y que, en los últimos 7 días, emitió aportes (contributed) de al menos 2 cuentas distintas a la tuya y un retiro (withdrawn) o una devolución (refunded).",
      events: [
        {
          names: ["contributed"],
          minAccounts: 2,
          excludePlayer: true,
          label: "aportes de al menos 2 cuentas distintas a la tuya (evento contributed)",
        },
        {
          names: ["withdrawn", "refunded"],
          minAccounts: 1,
          label: "un retiro al cumplir la meta o una devolución (evento withdrawn o refunded)",
        },
      ],
    },
    rewards: {
      xp: 750,
      achievement: { id: "crowd-builder", name: "Comunidad en marcha", icon: "🏅" },
      item: { id: "time-lock", name: "Candado de tiempo", icon: "⏳" },
    },
    nextQuest: "security-dungeon",
  },
  {
    id: 13,
    slug: "security-dungeon",
    title: "Mazmorra de seguridad",
    icon: "☠",
    region: "dungeon",
    description: "Encuentra, explota y corrige las vulnerabilidades de una bóveda.",
    story:
      "El Guardián detectó actividad extraña en la bóveda de Lumina: hay saldos negativos y fondos que cambian de titular sin firma. Entra, demuestra el ataque y ciérralo.",
    difficulty: "Difícil",
    estimatedTime: "45 min",
    xp: 750,
    prerequisites: ["fund-the-impossible"],
    objectives: [
      { id: "analyze", label: "Analiza la bóveda vulnerable" },
      { id: "exploit", label: "Escribe pruebas que demuestren los ataques" },
      { id: "fix", label: "Corrige withdraw() hasta que pasen todas las pruebas" },
      { id: "deploy", label: "Despliega tu bóveda corregida y deposita en ella" },
      { id: "guardian", label: "Supera los ataques del Guardián" },
    ],
    concepts: [
      "Evasión de autorización",
      "Desbordamiento",
      "Validación de entradas",
      "Seguridad basada en pruebas",
    ],
    build: [
      {
        title: "La bóveda vulnerable",
        body: "Copia este contrato en un proyecto nuevo (stellar contract init vault). Hay tres fallas en una sola función.",
        code: `#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env};

#[contracttype]
pub enum DataKey { Balance(Address) }

#[contract]
pub struct Vault;

#[contractimpl]
impl Vault {
    pub fn deposit(env: Env, from: Address, amount: i128) {
        from.require_auth();
        assert!(amount > 0, "monto inválido");
        let key = DataKey::Balance(from);
        let balance: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        env.storage().persistent().set(&key, &(balance + amount));
    }

    pub fn withdraw(env: Env, from: Address, amount: i128) {
        let key = DataKey::Balance(from);
        let balance: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        env.storage().persistent().set(&key, &(balance - amount));
    }

    pub fn balance(env: Env, of: Address) -> i128 {
        env.storage().persistent().get(&DataKey::Balance(of)).unwrap_or(0)
    }
}`,
      },
      {
        title: "Demuestra el robo",
        body: "Con la bóveda vulnerable esta prueba falla: el atacante se lleva el saldo sin la firma de la víctima. Escribe otras dos para el saldo negativo y el monto negativo.",
        code: `#[test]
#[should_panic]
fn attacker_cannot_withdraw_victim_funds() {
    let env = Env::default();
    let client = VaultClient::new(&env, &env.register(Vault, ()));
    let victim = Address::generate(&env);
    env.mock_all_auths();
    client.deposit(&victim, &100);
    env.set_auths(&[]); // nadie firmó nada
    client.withdraw(&victim, &100);
}`,
      },
      { title: "Corrige hasta ver todo en verde", command: "cargo test" },
      {
        title: "Despliega tu bóveda y deposita",
        body: "El Guardián ataca tu propio saldo, así que necesita que deposites al menos 1 unidad desde tu cuenta.",
        command:
          "stellar contract deploy --wasm target/wasm32v1-none/release/vault.wasm --source-account builder --network testnet\nstellar contract invoke --id CONTRACT_ID --source-account builder --network testnet -- deposit --from $(stellar keys address builder) --amount 10",
      },
      {
        title: "Lo que hará el Guardián",
        body: "Al verificar ejecutamos cuatro ataques en simulación, sin costo: la cuenta titular debe poder retirar; nadie puede retirar sin su firma; nadie puede retirar más de su saldo; y no se aceptan montos negativos. Mantén la interfaz: deposit, withdraw(from, amount) y balance(of).",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "Tres fallas clásicas",
        body: "Autorización ausente (cualquiera actúa en nombre de otra dirección), saldo sin validar (se puede quedar en negativo) y entradas sin validar (un i128 también puede ser negativo). Y una red de seguridad: con overflow-checks = true en el perfil release de Cargo.toml (la plantilla ya lo trae), una suma o resta que desborda hace fallar la transacción en vez de dar la vuelta en silencio.",
      },
      {
        level: "Orientación",
        title: "Quién firma",
        body: "Toda función que mueve fondos de una dirección debe llamar from.require_auth(). Que la función sea pública no significa que cualquiera pueda usarla con cualquier dirección.",
      },
      {
        level: "Pseudocódigo",
        title: "withdraw() segura",
        body: "withdraw(from, amount): require_auth(from) -> amount > 0 -> saldo >= amount -> guardar saldo - amount",
      },
      {
        level: "Código",
        title: "La corrección",
        code: `pub fn withdraw(env: Env, from: Address, amount: i128) {
    from.require_auth();
    assert!(amount > 0, "monto inválido");
    let key = DataKey::Balance(from);
    let balance: i128 = env.storage().persistent().get(&key).unwrap_or(0);
    assert!(balance >= amount, "saldo insuficiente");
    env.storage().persistent().set(&key, &(balance - amount));
}`,
        body: "Cada línea nueva cierra uno de los tres ataques.",
      },
    ],
    verification: {
      github: { bonusXp: 100, minCommits: 3 },
      type: "TESTS_PASSED",
      inputLabel: "ID de tu bóveda corregida",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que tu cuenta desplegó la bóveda y lanzamos contra ella los ataques en simulación. Necesitas un depósito previo desde tu cuenta.",
    },
    rewards: {
      xp: 750,
      achievement: { id: "bug-hunter", name: "Caza de errores", icon: "🏅" },
      item: { id: "security-audit", name: "Auditoría de seguridad", icon: "🛡" },
    },
    nextQuest: "verified-build",
  },
  {
    id: 14,
    slug: "verified-build",
    title: "El sello del Guardián",
    icon: "🔏",
    region: "lumina",
    description: "Compila tu contrato en GitHub Actions con atestación y despliega ese mismo WASM.",
    story:
      "Antes de llevar un contrato a la red principal, el Guardián exige una prueba de origen: quién lo compiló, desde qué código y con qué proceso. Un WASM compilado en tu máquina no basta.",
    difficulty: "Intermedia",
    estimatedTime: "25 min",
    xp: 750,
    prerequisites: ["security-dungeon"],
    objectives: [
      { id: "github", label: "Inicia sesión con GitHub y vincula tu billetera" },
      { id: "workflow", label: "Agrega el workflow de release al repositorio" },
      { id: "tag", label: "Publica un tag: el workflow compila, publica y atesta el WASM" },
      { id: "deploy", label: "Despliega el .wasm del release, no uno local" },
    ],
    concepts: ["Builds verificados", "GitHub Actions", "Atestaciones", "Cadena de suministro"],
    build: [
      {
        title: "El workflow",
        body: "Crea .github/workflows/release.yml. Usa el workflow reutilizable de stellar-expert fijado a un commit (no a una rama ni a un tag, que pueden cambiar). Ajusta relative_path y package a tu contrato.",
        code: RELEASE_WORKFLOW,
      },
      {
        title: "Publica un release",
        body: "El tag dispara el workflow: compila, crea el release con el .wasm y su atestación de procedencia. El release se nombra con el tag, el paquete y la versión de la CLI (por ejemplo v1_hello-world_v0.0.0_cli28.1.0).",
        command: "git tag v1 && git push origin v1",
      },
      {
        title: "Despliega el WASM publicado",
        body: "El workflow incrusta el repositorio de origen como metadato (source_repo), así que su hash no coincide con un build local. Descarga el archivo del último release (se llama paquete_vVERSION.wasm) y despliega ese.",
        command:
          "gh release download --pattern '*.wasm'\nstellar contract deploy --wasm hello-world_v0.0.0.wasm --source-account builder --network testnet",
      },
      {
        title: "Compruébalo tú",
        body: "La CLI de GitHub verifica la atestación localmente:",
        command: "gh attestation verify hello-world_v0.0.0.wasm --owner TU_USUARIO",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "Qué prueba un build verificado",
        body: "Que un WASM concreto salió de un workflow concreto, desde un commit concreto de tu repositorio. No dice nada sobre si el código es seguro: eso lo cubren las pruebas y las auditorías.",
      },
      {
        level: "Orientación",
        title: "Permisos del workflow",
        body: "Sin id-token: write, contents: write y attestations: write en el propio archivo el workflow no puede crear el release ni la atestación. En los planes Free, Pro y Team las atestaciones solo funcionan en repositorios públicos.",
      },
      {
        level: "Pseudocódigo",
        title: "El proceso",
        body: "release.yml -> push del tag -> el workflow compila y atesta -> descargar el .wasm -> desplegar ese archivo -> verificar",
      },
      {
        level: "Código",
        title: "Nombre del archivo",
        body: "El workflow nombra el WASM con el paquete y la versión de Cargo.toml. Lista los releases y sus archivos si no sabes cuál es:",
        code: "gh release list\ngh release view --json tagName,assets --jq '.tagName, .assets[].name'",
      },
    ],
    verification: {
      type: "BUILD_ATTESTED",
      inputLabel: "ID del contrato desplegado desde el release",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que tu cuenta desplegó el contrato y que su WASM tiene una atestación de GitHub en un repositorio de tu cuenta. Necesitas la sesión de GitHub y esta billetera vinculada.",
    },
    rewards: {
      xp: 750,
      achievement: { id: "guardian-seal", name: "Sello del Guardián", icon: "🏅" },
      item: { id: "attestation", name: "Atestación de build", icon: "🔏" },
    },
    nextQuest: "final-boss",
  },
  {
    id: 15,
    slug: "final-boss",
    title: "Jefe final — El mercado de Lumina",
    icon: "🐉",
    region: "boss",
    description:
      "Publica una dApp completa en Stellar y consigue usuarios reales. Sin pistas ni mapa.",
    story:
      "Lumina abre su primer mercado. Todo lo aprendido —billeteras, tokens, custodia, eventos y seguridad— en una sola creación que otras personas usen de verdad.",
    difficulty: "Jefe",
    estimatedTime: "90 min",
    xp: 2000,
    prerequisites: ["security-dungeon"],
    objectives: [
      { id: "contract", label: "Diseña y despliega tu propio contrato desde tu cuenta" },
      { id: "frontend", label: "Construye una interfaz web que se conecte con billeteras" },
      { id: "events", label: "Emite un evento con la dirección de cada participante" },
      { id: "users", label: "Consigue que al menos 3 cuentas distintas a la tuya lo usen" },
    ],
    concepts: ["Todo lo anterior"],
    build: [
      {
        title: "La consigna",
        body: "Tú eliges la idea: mercado, propinas, votaciones, rifas, reservas… La única regla técnica: cada interacción emite un #[contractevent] cuyo primer #[topic] es la dirección de quien participa. Así el Guardián cuenta a tus usuarios en la cadena.",
      },
      {
        title: "Cómo se verifica",
        body: "Tu cuenta debe haber desplegado el contrato y, en los últimos 7 días, el contrato debe haber emitido eventos de al menos 3 cuentas distintas a la tuya. Invita a otras personas a usar tu interfaz.",
      },
    ],
    hints: [
      {
        level: "Concepto",
        title: "Cómo se cuentan tus usuarios",
        body: "Cada interacción debe pasar por require_auth() de quien participa y emitir un evento con su dirección como primer #[topic]: así cada cuenta firmó y queda registrada. Para la interfaz, Stellar Wallets Kit conecta Freighter, xBull, Lobstr y otras con una sola API, y el SDK de JavaScript genera el cliente de tu contrato con stellar contract bindings typescript.",
      },
    ],
    verification: {
      github: { bonusXp: 150, minCommits: 5 },
      type: "CUSTOM",
      inputLabel: "ID del contrato de tu dApp",
      placeholder: "CXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
      helper:
        "Comprobamos que tu cuenta desplegó el contrato y que, en los últimos 7 días, emitió eventos de al menos 3 cuentas distintas a la tuya.",
      events: [
        {
          minAccounts: 3,
          excludePlayer: true,
          label:
            "eventos de al menos 3 cuentas distintas a la tuya, con su dirección como primer #[topic]",
        },
      ],
    },
    rewards: {
      xp: 2000,
      achievement: { id: "lumina-architect", name: "Corazón de Lumina", icon: "🐉" },
      item: { id: "dapp", name: "dApp en producción", icon: "🚀" },
    },
  },
];

export const QUEST_BY_SLUG = Object.fromEntries(QUESTS.map((q) => [q.slug, q])) as Record<
  string,
  Quest
>;

export function getQuest(slug: string): Quest | undefined {
  return QUEST_BY_SLUG[slug];
}
