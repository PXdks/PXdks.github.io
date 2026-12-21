/**
 * 探测令牌对 Discussion 的变更类操作权限（无损、可逆）：
 *  closeDiscussion 再立刻 reopenDiscussion。若连 close 都 FORBIDDEN，
 * 说明所有修改/删除类操作都需要更高权限，只能由仓库管理员在浏览器里手动清理。
 */
const { gql, OWNER, REPO } = require('./gh-graphql')

;(async () => {
  const d = (await gql(`query($o:String!,$n:String!){ repository(owner:$o,name:$n){ discussion(number:3){ id closed } } }`, { o: OWNER, n: REPO })).data
  const disc = d.repository.discussion
  console.log('Discussion #3:', disc.id, '| closed =', disc.closed)

  const close = await gql(`mutation($id:ID!){ closeDiscussion(input:{discussionId:$id}){ discussion { id closed } } }`, { id: disc.id })
  if (close.errors) {
    console.log('closeDiscussion ->', close.errors[0].type, ':', close.errors[0].message)
    process.exit(0)
  }
  console.log('closeDiscussion -> 成功, closed =', close.data.closeDiscussion.discussion.closed)

  const reopen = await gql(`mutation($id:ID!){ reopenDiscussion(input:{discussionId:$id}){ discussion { id closed } } }`, { id: disc.id })
  if (reopen.errors) {
    console.log('reopenDiscussion ->', reopen.errors[0].type, ':', reopen.errors[0].message)
    process.exit(1)
  }
  console.log('reopenDiscussion -> 成功, closed =', reopen.data.reopenDiscussion.discussion.closed)
})().catch(e => { console.error('FAILED:', e.message); process.exit(1) })
