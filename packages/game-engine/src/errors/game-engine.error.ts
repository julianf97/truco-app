export class GameEngineError extends Error {
    // Inicializa un error de dominio serializable y sin dependencias de infraestructura.
    public constructor(
        public readonly code: string,
        message: string
    ) {
        super(message);
        this.name = "GameEngineError";
    }
}