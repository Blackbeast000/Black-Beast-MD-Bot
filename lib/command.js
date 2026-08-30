import {
  readdir
} from "fs/promises";

import {
  join
} from "path";

import {
  pathToFileURL
} from "url";


const commands = [];


export function registerCommand(
  options,
  handler
) {

  if (!options?.name) {

    throw new Error(
      "Command must have a name."
    );
  }

  if (
    typeof handler !==
    "function"
  ) {

    throw new Error(
      `Handler missing for ${options.name}`
    );
  }


  const command = {

    name:
      options.name
        .toLowerCase(),

    aliases:
      (
        options.aliases ||
        []
      ).map(
        alias =>
          alias.toLowerCase()
      ),

    category:
      options.category ||
      "general",

    description:
      options.description ||
      "No description",

    ownerOnly:
      Boolean(
        options.ownerOnly
      ),

    groupOnly:
      Boolean(
        options.groupOnly
      ),

    adminOnly:
      Boolean(
        options.adminOnly
      ),

    botAdminOnly:
      Boolean(
        options.botAdminOnly
      ),

    handler
  };


  const existing =
    commands.find(
      cmd =>
        cmd.name ===
        command.name
    );


  if (existing) {

    throw new Error(
      `Duplicate command: ${command.name}`
    );
  }


  commands.push(command);

}


export function findCommand(
  name
) {

  const search =
    String(name || "")
      .toLowerCase();


  return commands.find(
    command =>

      command.name ===
        search ||

      command.aliases
        .includes(search)
  );

}


export function getCommands() {

  return [
    ...commands
  ];

}


async function loadDirectory(
  directory
) {

  let entries;

  try {

    entries =
      await readdir(
        directory,
        {
          withFileTypes: true
        }
      );

  } catch {

    return;
  }


  for (
    const entry of entries
  ) {

    const fullPath =
      join(
        directory,
        entry.name
      );


    if (
      entry.isDirectory()
    ) {

      await loadDirectory(
        fullPath
      );

      continue;
    }


    if (
      !entry.name
        .endsWith(".js")
    ) {

      continue;
    }


    try {

      await import(
        pathToFileURL(
          fullPath
        ).href
      );

      console.log(
        `✅ Plugin loaded: ${entry.name}`
      );

    } catch (error) {

      console.log(
        `❌ Plugin failed: ${entry.name}`
      );

      console.log(
        error?.message ||
        error
      );

    }

  }

}


export async function loadPlugins() {

  const pluginPath =
    join(
      process.cwd(),
      "plugins"
    );


  await loadDirectory(
    pluginPath
  );


  console.log(
    `🧩 ${commands.length} commands loaded`
  );

}
