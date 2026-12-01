import { Op } from "sequelize";
import Usuario from "../../models/Usuario.js";
import { scrypt, randomBytes } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

// Gera o hash da senha (a senha nunca é salva em texto puro no banco)
const gerarHash = async (senha) => {
    const salt = randomBytes(16).toString("hex");
    const hash = await scryptAsync(senha, salt, 64);
    return `${salt}:${hash.toString("hex")}`;
};

// Monta a resposta do usuário sem a senha (o hash nunca sai da API)
const semSenha = (usuario) => ({
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    createdAt: usuario.createdAt,
    updatedAt: usuario.updatedAt,
});

// GET /api/usuarios
const listar = async (req, res) => {
    try {
        const usuarios = await Usuario.findAll({
            attributes: ["id", "nome", "email", "createdAt"],
            order: [["createdAt", "DESC"]],
        });
        res.json(usuarios);
    } catch (error) {
        console.error("Erro ao listar usuários:", error);
        res.status(500).json({ erro: "Erro ao listar usuários." });
    }
}

// GET /api/usuarios/:id
const buscar = async (req, res) => {
    try {
        const usuario = await Usuario.findByPk(req.params.id, {
            attributes: ["id", "nome", "email", "createdAt"],
        });

        if (!usuario) {
            return res.status(404).json({ erro: "Usuário não encontrado." });
        }

        res.json(usuario);
    } catch (error) {
        console.error("Erro ao recuperar usuário:", error);
        res.status(500).json({ erro: "Erro ao recuperar usuário." });
    }
}

// POST /api/usuarios
const salvar = async (req, res) => {
    try {
        const { nome, email, senha } = req.body;

        if (!nome || !email || !senha) {
            return res.status(400).json({ erro: "Preencha todos os campos." });
        }

        if (senha.length < 8) {
            return res.status(400).json({ erro: "A senha deve ter pelo menos 8 caracteres." });
        }

        const existente = await Usuario.findOne({ where: { email } });
        if (existente) {
            return res.status(409).json({ erro: "E-mail já cadastrado." });
        }

        const usuario = await Usuario.create({ nome, email, senha: await gerarHash(senha) });
        res.status(201).json(semSenha(usuario));
    } catch (error) {
        console.error("Erro ao salvar usuário:", error);
        res.status(500).json({ erro: "Erro ao cadastrar usuário." });
    }
}

// PUT /api/usuarios/:id
const atualizar = async (req, res) => {
    try {
        const { nome, email, senha } = req.body;
        const id = req.params.id;

        const usuario = await Usuario.findByPk(id);

        if (!usuario) {
            return res.status(404).json({ erro: "Usuário não encontrado." });
        }

        if (!nome || !email) {
            return res.status(400).json({ erro: "Preencha nome e e-mail." });
        }

        // Procura outro usuário (id diferente) com o mesmo e-mail
        const existente = await Usuario.findOne({
            where: { email, id: { [Op.ne]: id } },
        });
        if (existente) {
            return res.status(409).json({ erro: "E-mail já cadastrado." });
        }

        const dados = { nome, email };

        // A senha só é alterada se o campo for preenchido
        if (senha) {
            if (senha.length < 8) {
                return res.status(400).json({ erro: "A senha deve ter pelo menos 8 caracteres." });
            }
            dados.senha = await gerarHash(senha);
        }

        await usuario.update(dados);
        res.json(semSenha(usuario));
    } catch (error) {
        console.error("Erro ao atualizar usuário:", error);
        res.status(500).json({ erro: "Erro ao atualizar usuário." });
    }
}

// DELETE /api/usuarios/:id
const excluir = async (req, res) => {
    try {
        const usuario = await Usuario.findByPk(req.params.id);

        if (!usuario) {
            return res.status(404).json({ erro: "Usuário não encontrado." });
        }

        await usuario.destroy();
        res.status(204).send();
    } catch (error) {
        console.error("Erro ao excluir usuário:", error);
        res.status(500).json({ erro: "Erro ao excluir usuário." });
    }
}

export default {
    listar,
    buscar,
    salvar,
    atualizar,
    excluir
}
