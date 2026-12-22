/** Reads the public methods of a class and its base classes. */
import ts from 'typescript';
import { readPropertyName } from '../../../../shared/ast/parse-source.js';
import type { MethodMember } from '../../../../model/library-model.js';
import { readJsDoc } from '../../../../shared/ast/read-js-doc.js';
import type { AngularDeclaration } from '../angular-metadata/read-angular-declaration.js';
import { printType } from '../read-member-type.js';

const LIFECYCLE_HOOKS = new Set([
  'ngOnInit', 'ngOnChanges', 'ngDoCheck', 'ngAfterContentInit', 'ngAfterContentChecked',
  'ngAfterViewInit', 'ngAfterViewChecked', 'ngOnDestroy', 'writeValue', 'registerOnChange',
  'registerOnTouched', 'setDisabledState', 'validate', 'registerOnValidatorChange',
]);
const MAX_METHODS = 40;

/** Reads the methods of the classes. All overloads of a name come from the nearest class that has it. */
export function readMethods(classes: ts.ClassDeclaration[], namespaces: Set<string>, declaration?: AngularDeclaration): MethodMember[] {
  if (declaration?.kind === 'pipe' || declaration?.kind === 'ngmodule') return [];
  const methods: MethodMember[] = [];
  const owners = new Map<string, ts.Node>();
  for (const member of classes.flatMap((node) => [...node.members])) {
    if (!ts.isMethodDeclaration(member) || !isPublic(member)) continue;
    const name = readPropertyName(member.name);
    if (name && !owners.has(name)) owners.set(name, member.parent);
    if (name && owners.get(name) !== member.parent) continue;
    if (!name || name.startsWith('ɵ') || name.startsWith('_') || LIFECYCLE_HOOKS.has(name)) continue;
    const parameters = member.parameters.map((parameter) => parameter.getText()).join(', ');
    const returnType = printType(member.type, namespaces) ?? 'void';
    const isStatic = member.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.StaticKeyword);
    let signature = `${isStatic ? 'static ' : ''}${name}(${parameters}): ${returnType}`;
    for (const space of namespaces) signature = signature.split(`${space}.`).join('');
    methods.push({ name, signature, description: readJsDoc(member).description });
    if (methods.length >= MAX_METHODS) break;
  }
  return methods;
}

function isPublic(member: ts.ClassElement): boolean {
  if (member.name && ts.isPrivateIdentifier(member.name)) return false;
  const flags = ts.getCombinedModifierFlags(member as ts.Declaration);
  return (flags & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)) === 0;
}
